import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { mathpixConfigured, pdfToMarkdown } from "@/lib/mathpix-pdf";
import { chunkMarkdown } from "@/lib/markdown-chunker";
import { structureQuestions } from "@/lib/structure-questions";
import { dedupeByContent } from "@/lib/page-windows";
import { computeContentHash } from "@/lib/question-classifier";
import type { CanonicalQuestion } from "@/lib/extract-normalizer";

export async function POST(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const formData = await request.formData();
        const file = formData.get('file') as File;
        const folderId = formData.get('folderId') as string;
        const taxonomyIdsRaw = formData.get('taxonomyIds') as string;
        const taxonomyIds: string[] = taxonomyIdsRaw ? JSON.parse(taxonomyIdsRaw) : [];

        if (!file || (!folderId && taxonomyIds.length === 0)) {
            return NextResponse.json({ success: false, error: "Missing file or topic selection" }, { status: 400 });
        }
        if (!mathpixConfigured()) {
            return NextResponse.json({ error: "Mathpix credentials missing." }, { status: 500 });
        }
        if (!process.env.GROQ_API_KEY) {
            return NextResponse.json({ error: "GROQ_API_KEY is not set." }, { status: 500 });
        }

        // ── 1. Mathpix async PDF: send whole document, poll, fetch markdown ──
        console.log(`[EXTRACT-PDF] Sending ${file.name} to Mathpix Async API...`);
        const cleanedText = await pdfToMarkdown(file);
        console.log(`[EXTRACT-PDF] Got ${cleanedText.length} chars of markdown.`);

        // ── 2. Structure via Groq in overlapping chunks (replaces the brittle
        //       regex parser); dedupe the chunk overlap ──
        const chunks = chunkMarkdown(cleanedText, 6000, 1);
        console.log(`[EXTRACT-PDF] Structuring ${chunks.length} chunks via LLM (Gemini 3.5-flash, Groq fallback)...`);
        const chunkResults = await Promise.allSettled(
            chunks.map((c, i) =>
                structureQuestions(c).then(qs => ({ qs, sourceChunk: c, idx: i }))
            )
        );
        let extracted: { q: CanonicalQuestion; sourceChunk: string }[] = [];
        for (const result of chunkResults) {
            if (result.status === 'fulfilled') {
                for (const q of result.value.qs) extracted.push({ q, sourceChunk: result.value.sourceChunk });
            } else {
                console.error(`[EXTRACT-PDF] Chunk failed: ${result.reason?.message ?? result.reason}`);
            }
        }
        // In-batch dedupe: keep the first occurrence and its source chunk
        const deduped = new Set<string>();
        extracted = extracted.filter(({ q }) => {
            const key = q.questionContent.toLowerCase().replace(/\s+/g, ' ');
            if (deduped.has(key)) return false;
            deduped.add(key);
            return true;
        });
        console.log(`[EXTRACT-PDF] ${extracted.length} questions after in-batch dedupe.`);

        // Post-LLM solution reconciliation: if a question has no explanation but
        // another question (from a different chunk) has an explanation that starts
        // with the same question number, merge them.
        const qNumRe = /^(?:Sol\.?\s*|Solution\s*)?(\d+)[\.\)\s]/;
        const contentNum = (c: string) => { const m = qNumRe.exec(c.trim()); return m ? m[1] : null; };
        // Build a map from question number → explanation
        const solByNum = new Map<string, string>();
        for (const { q } of extracted) {
          const num = contentNum(q.explanation || '');
          if (num && q.explanation) {
            if (!solByNum.has(num)) solByNum.set(num, q.explanation);
          }
        }
        for (const item of extracted) {
          if (!item.q.explanation) {
            const num = contentNum(item.q.questionContent);
            if (num && solByNum.has(num)) {
              item.q.explanation = solByNum.get(num)!;
            }
          }
        }
        // Remove standalone solution-only entries (where content starts with "Sol." and explanation is empty after merge)
        extracted = extracted.filter(({ q }) => {
          const c = q.questionContent.trim();
          return !/^Sol\.?\s/i.test(c);
        });

        // Cross-run dedupe: drop questions whose contentHash already exists in an
        // APPROVED question, so re-extracting a chapter skips already-processed content.
        const hashed = extracted.map(({ q }) => ({ q, hash: computeContentHash(q.questionContent) }));
        const existing = await prisma.question.findMany({
            where: { status: 'APPROVED', contentHash: { in: hashed.map(h => h.hash) } },
            select: { contentHash: true },
        });
        const existingHashes = new Set(existing.map(e => e.contentHash));
        const seenInRun = new Set<string>();
        const toSave = extracted.filter(({ q }) => {
            const hash = computeContentHash(q.questionContent);
            if (existingHashes.has(hash) || seenInRun.has(hash)) return false;
            seenInRun.add(hash);
            return true;
        });
        const skipped = extracted.length - toSave.length;
        console.log(`[EXTRACT-PDF] ${toSave.length} new, ${skipped} duplicates skipped.`);

        // ── 3. Resolve class/subject/board from the selected taxonomy ──
        let resolvedClassName = "Class 12";
        let resolvedSubjectName = "Mathematics";
        let board: string | null = null;
        if (taxonomyIds.length > 0) {
            const firstTaxonomy = await prisma.tagTaxonomy.findUnique({
                where: { id: taxonomyIds[0] },
                include: { parent: { include: { parent: { include: { parent: true } } } } }
            });
            let node: any = firstTaxonomy;
            while (node) {
                if (node.type === 'CLASS') resolvedClassName = node.name;
                if (node.type === 'SUBJECT') resolvedSubjectName = node.name;
                if (node.boardType) board = node.boardType;
                node = node.parent;
            }
        }
        const examType = board === 'JEE_MAIN' ? 'JEE' : (board && board !== 'CBSE') ? board : 'Board';

        // ── 4. Save as DRAFT + tag with the selected chapter ──
        const userRole = (session.user as any).role;
        const createdById = (session.user as any).id || 'admin';
        let savedCount = 0;

        for (const { q, sourceChunk } of toSave) {
            const hash = computeContentHash(q.questionContent);
            const created = await prisma.question.create({
                data: {
                    content: q.questionContent,
                    contentHash: hash,
                    options: q.options,
                    correctAnswer: q.correctAnswer,
                    explanation: q.explanation,
                    type: q.type, // already validated by the normalizer against the enum
                    difficulty: q.difficulty, // classified by the LLM, validated by the normalizer
                    subject: resolvedSubjectName,
                    class: resolvedClassName,
                    examType,
                    tags: q.tags ?? [],
                    status: "DRAFT",
                    scope: userRole === 'TEACHER' ? 'TEACHER_PRIVATE' : 'PUBLIC',
                    originalRawText: sourceChunk,
                    createdById,
                    ...(folderId ? { knowledgeFolderId: folderId } : {}),
                }
            });
            for (const tid of taxonomyIds) {
                await prisma.questionTag.create({ data: { questionId: created.id, tagId: tid } });
            }
            savedCount++;
        }

        return NextResponse.json({
            success: true,
            savedCount,
            totalFound: extracted.length,
            duplicatesSkipped: skipped,
            rawMarkdown: cleanedText.substring(0, 50000)
        });
    } catch (error: any) {
        console.error(`[EXTRACT-PDF] Fatal Error:`, error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
