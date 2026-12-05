import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { pastPaperFields } from "@/lib/past-paper";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { deriveProvenance, provenanceApprovalError } from "@/lib/question-provenance";
import { structuralApprovalError } from "@/lib/question-qa";
import { figureApprovalError } from "@/lib/question-figures";
import { isPremiumSubscription } from "@/lib/subscription";
import { browserOrder, parseBrowserFilters } from "@/lib/question-browser";
import { browserFacets, browserSources, filteredWhere } from "@/lib/question-browser-server";

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status");
        const subject = searchParams.get("subject");
        const classLevel = searchParams.get("class");
        const topic = searchParams.get("topic");
        const subTopic = searchParams.get("subTopic");
        const examType = searchParams.get("examType");
        const difficulty = searchParams.get("difficulty");
        const type = searchParams.get("type");
        const scope = searchParams.get("scope");
        const bookId = searchParams.get("bookId");
        const bookChapterId = searchParams.get("bookChapterId");
        const bookExerciseId = searchParams.get("bookExerciseId");

        const session = await getServerSession(authOptions);

        // Question Bank is a Premium teacher feature; other roles keep their existing scoped read.
        if ((session?.user as any)?.role === 'TEACHER') {
            const caller = await prisma.user.findUnique({ where: { id: (session!.user as any).id }, select: { subscription: true } });
            if (!isPremiumSubscription(caller?.subscription)) {
                return NextResponse.json({ error: 'This feature requires a premium subscription.' }, { status: 403 });
            }
        }

        const filter: any = {};
        if (status) filter.status = status;
        if (subject) filter.subject = subject;
        if (classLevel) filter.class = classLevel;
        if (topic) filter.topic = topic;
        if (subTopic) filter.subTopic = subTopic;
        if (examType) filter.examType = examType;
        if (difficulty) filter.difficulty = difficulty;
        if (type) filter.type = type;
        if (bookId) filter.bookId = bookId;
        if (bookChapterId) filter.bookChapterId = bookChapterId;
        if (bookExerciseId) filter.bookExerciseId = bookExerciseId;

        // Scope filtering: teachers see their private questions + public, admin sees all
        if (session?.user) {
            const role = (session.user as any).role;
            const userId = (session.user as any).id;
            if (role === 'ADMIN') {
                // Admin sees all
            } else if (role === 'TEACHER') {
                // Teachers see PUBLIC + their own TEACHER_PRIVATE
                filter.OR = [
                    { scope: 'PUBLIC' },
                    { scope: 'TEACHER_PRIVATE', createdById: userId }
                ];
            } else {
                // Students only see APPROVED public questions
                filter.status = 'APPROVED';
                filter.scope = 'PUBLIC';
            }
        } else {
            // Unauthenticated users only see APPROVED public questions
            filter.status = 'APPROVED';
            filter.scope = 'PUBLIC';
        }

        // ?paged=1 (admins): one page of questions matching the shared filters (lib/question-browser), with the
        // total and, with ?facets=1, counts per type, difficulty and topic. Without it, every question, as before.
        const paged = searchParams.get("paged") === "1" && (session?.user as any)?.role === 'ADMIN';
        const browser = paged ? parseBrowserFilters(searchParams) : null;
        const viewer = { userId: (session?.user as any)?.id ?? '', role: 'ADMIN' };
        const sources = browser ? await browserSources(browser) : [];
        const pagedWhere = browser ? filteredWhere(browser, viewer, sources) : null;
        const [total, facets] = browser && pagedWhere
            ? await Promise.all([
                prisma.question.count({ where: pagedWhere }),
                searchParams.get("facets") === "1" ? browserFacets(browser, viewer, sources) : Promise.resolve(undefined),
            ])
            : [undefined, undefined];

        const questions = await prisma.question.findMany({
            where: pagedWhere ?? filter,
            ...(browser ? { skip: (browser.page - 1) * browser.pageSize, take: browser.pageSize } : {}),
            include: {
                createdBy: {
                    select: {
                        firstName: true,
                        lastName: true,
                        role: true,
                    }
                },
                questionTags: {
                    include: {
                        tag: {
                            select: { name: true, type: true }
                        }
                    }
                },
                book: { select: { id: true, title: true, edition: true, publisher: true, className: true } },
                bookChapter: { select: { id: true, chapterNumber: true, name: true } },
                bookExercise: { select: { id: true, code: true, title: true } },
            },
            orderBy: browser ? browserOrder(browser.sort) : { createdAt: 'desc' },
        });

        // Merge taxonomy tag names into each question's tags array
        // Also populate topic/subTopic/class/subject from taxonomy types if empty
        // And detect duplicates by contentHash
        const nonNullHash = questions.filter(q => q.contentHash).map(q => q.contentHash as string);
        const dupMap = new Map<string, { id: string; content: string; status: string }>();
        if (nonNullHash.length > 0) {
            const dupRows = await prisma.question.findMany({
                where: { contentHash: { in: nonNullHash } },
                select: { id: true, content: true, status: true, contentHash: true },
            });
            // For each hash, pick the first non-matching ID as the duplicate target
            for (const row of dupRows) {
                if (!dupMap.has(row.contentHash!)) {
                    dupMap.set(row.contentHash!, { id: row.id, content: row.content, status: row.status });
                }
            }
        }

        const enriched = questions.map(q => {
            const taxonomyNames = q.questionTags
                .map(qt => qt.tag.name)
                .filter(Boolean);
            const taxonomyTagIds = q.questionTags.map(qt => qt.tagId);
            const mergedTags = taxonomyNames.length > 0
                ? [...new Set([...(q.tags || []), ...taxonomyNames])]
                : q.tags;

            // Populate topic/subTopic/class/subject from taxonomy types
            const classTax = q.questionTags.find(qt => qt.tag.type === 'CLASS');
            const subjectTax = q.questionTags.find(qt => qt.tag.type === 'SUBJECT');
            const topicTax = q.questionTags.find(qt => qt.tag.type === 'TOPIC');
            const subTopicTax = q.questionTags.find(qt => qt.tag.type === 'SUBTOPIC');

            // Duplicate detection
            let duplicateOf = null;
            if (q.contentHash && dupMap.has(q.contentHash)) {
                const candidate = dupMap.get(q.contentHash)!;
                if (candidate.id !== q.id) {
                    duplicateOf = candidate;
                }
            }

            const { questionTags, ...rest } = q;
            return {
                ...rest,
                tags: mergedTags,
                taxonomyTagIds,
                class: rest.class || classTax?.tag.name || '',
                subject: rest.subject || subjectTax?.tag.name || '',
                topic: rest.topic || topicTax?.tag.name || '',
                subTopic: rest.subTopic || subTopicTax?.tag.name || '',
                duplicateOf,
            };
        });

        return NextResponse.json(browser
            ? { questions: enriched, total, page: browser.page, pageSize: browser.pageSize, facets }
            : { questions: enriched });
    } catch (error) {
        console.error("Failed to fetch questions:", error);
        return NextResponse.json({ error: "Failed to fetch questions" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const role = (session.user as any).role;
        const userId = (session.user as any).id;

        // Only ADMIN can populate the main question bank
        // Teachers can add questions but they go to TEACHER_PRIVATE scope
        if (role !== 'ADMIN' && role !== 'TEACHER') {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        // Question Bank is a Premium-gated teacher feature (ADMIN is exempt).
        if (role === 'TEACHER') {
            const caller = await prisma.user.findUnique({ where: { id: userId }, select: { subscription: true } });
            if (!isPremiumSubscription(caller?.subscription)) {
                return NextResponse.json({ error: "This feature requires a premium subscription." }, { status: 403 });
            }
        }

        const body = await req.json();
        const questions = Array.isArray(body) ? body : [body];

        const mapType = (type: string): "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "INTEGER" | "TRUE_FALSE" | "SUBJECTIVE" | "FILL_IN_BLANKS" | "ASSERTION_REASONING" | "CASE_STUDY" | "VERY_SHORT_ANSWER" | "SHORT_ANSWER" | "LONG_ANSWER" => {
            if (!type) return "SINGLE_CHOICE";
            const t = type.toUpperCase().replace(/\s+/g, '_');
            if (t.includes("MULTIPLE")) return "MULTIPLE_CHOICE";
            if (t.includes("SUBJECTIVE")) return "SUBJECTIVE";
            if (t.includes("TRUE")) return "TRUE_FALSE";
            if (t.includes("INTEGER")) return "INTEGER";
            if (t.includes("FILL")) return "FILL_IN_BLANKS";
            if (t.includes("ASSERTION")) return "ASSERTION_REASONING";
            if (t.includes("CASE")) return "CASE_STUDY";
            if (t.includes("VERY_SHORT")) return "VERY_SHORT_ANSWER";
            if (t.includes("SHORT")) return "SHORT_ANSWER";
            if (t.includes("LONG")) return "LONG_ANSWER";
            return "SINGLE_CHOICE";
        };

        const mapDifficulty = (diff: string): "EASY" | "MEDIUM" | "HARD" => {
            if (!diff) return "MEDIUM";
            const d = diff.toUpperCase();
            return ["EASY", "MEDIUM", "HARD"].includes(d) ? d as "EASY" | "MEDIUM" | "HARD" : "MEDIUM";
        };

        const scope = role === 'ADMIN' ? 'PUBLIC' : 'TEACHER_PRIVATE';

        const downgraded: Array<{ index: number; reason: string }> = [];

        const created = await prisma.$transaction(async (tx) => {
            const results: any[] = [];
            for (const [index, q] of questions.entries()) {
                const content = q.content || '';
                const options = q.options || [];
                const correctAnswer = q.correctAnswer || '';
                const explanation = q.explanation || '';
                const type = mapType(q.type);

                const bookId = role === 'ADMIN' && q.bookId ? q.bookId : null;
                const sourcePageStart = role === 'ADMIN' && Number.isInteger(q.sourcePageStart) ? q.sourcePageStart : null;
                const sourcePageEnd = role === 'ADMIN' && Number.isInteger(q.sourcePageEnd) ? q.sourcePageEnd : null;
                const printedNumber = role === 'ADMIN' ? (q.printedNumber || null) : null;
                const provenance = deriveProvenance(bookId);

                let status: string = role === 'ADMIN' ? (q.status || "APPROVED") : "PENDING_REVIEW";
                if (status === 'APPROVED') {
                    // The Question Bank acceptance gate: a book-sourced question
                    // (has a bookId) needs its source page and printed number, and
                    // no question with an error-severity structural QA issue
                    // (duplicate/missing options, an unresolvable answer) may be
                    // approved either -- see lib/question-provenance.ts and
                    // lib/question-qa.ts. Rather than fail the whole batch over
                    // one bad question, hold just that one back for human review
                    // and say why, so the rest of a legitimate bulk import lands.
                    // The figure half of the same gate (lib/question-figures.ts).
                    // This row doesn't exist yet, so no PageFigure could already be
                    // linked to it -- the placeholder id only matters for that
                    // lookup, which correctly comes back empty either way.
                    const figureReason = (bookId && sourcePageStart != null && sourcePageEnd != null)
                        ? await figureApprovalError({ id: `pending-${index}`, bookId, sourcePageStart, sourcePageEnd, content, explanation })
                        : null;
                    const reasons = [
                        provenanceApprovalError({ provenance, bookId, sourcePageStart, sourcePageEnd, printedNumber }),
                        structuralApprovalError({ content, options, correctAnswer, explanation, type }),
                        figureReason,
                    ].filter((r): r is string => r != null);
                    if (reasons.length > 0) {
                        status = 'PENDING_REVIEW';
                        downgraded.push({ index, reason: reasons.join(' | ') });
                    }
                }

                const question = await tx.question.create({
                    data: {
                        content,
                        options,
                        correctAnswer,
                        explanation,
                        tags: Array.isArray(q.tags) ? q.tags : [],
                        ...pastPaperFields(Array.isArray(q.tags) ? q.tags : []),
                        type,
                        difficulty: mapDifficulty(q.difficulty),
                        subject: q.subject || "Mathematics",
                        class: q.class || "Class 12",
                        scope,
                        status: status as any,
                        provenance,
                        createdById: userId,
                        bookId,
                        bookChapterId: role === 'ADMIN' && q.bookChapterId ? q.bookChapterId : null,
                        bookExerciseId: role === 'ADMIN' && q.bookExerciseId ? q.bookExerciseId : null,
                        printedNumber,
                        printedSubpart: role === 'ADMIN' ? (q.printedSubpart || null) : null,
                        sourcePageStart,
                        sourcePageEnd,
                    }
                });
                const tagIds: string[] = [];
                if (Array.isArray(q.taxonomyTagIds)) {
                    tagIds.push(...q.taxonomyTagIds);
                } else if (q.tagTaxonomyId) {
                    tagIds.push(q.tagTaxonomyId);
                }
                for (const tid of tagIds) {
                    await tx.questionTag.create({
                        data: { questionId: question.id, tagId: tid }
                    });
                }
                // Merge taxonomy names into tags if we have tagIds
                if (tagIds.length > 0) {
                    const taxonomies = await tx.tagTaxonomy.findMany({
                        where: { id: { in: tagIds } },
                        select: { name: true, type: true }
                    });
                    const taxonomyNames = taxonomies.map(t => t.name).filter(Boolean);
                    const existingTags: string[] = Array.isArray(q.tags) ? q.tags : [];
                    const mergedTags = [...new Set([...existingTags, ...taxonomyNames])];
                    const questionUpdateData: any = {};
                    if (mergedTags.length > existingTags.length) {
                        questionUpdateData.tags = mergedTags;
                    }
                    // Set topic/subTopic/class/subject from taxonomy if not already set
                    const classTax = taxonomies.find(t => t.type === 'CLASS');
                    const subjectTax = taxonomies.find(t => t.type === 'SUBJECT');
                    const topicTax = taxonomies.find(t => t.type === 'TOPIC');
                    const subTopicTax = taxonomies.find(t => t.type === 'SUBTOPIC');
                    if (!q.class && classTax) questionUpdateData.class = classTax.name;
                    if (!q.subject && subjectTax) questionUpdateData.subject = subjectTax.name;
                    if (topicTax) questionUpdateData.topic = topicTax.name;
                    if (subTopicTax) questionUpdateData.subTopic = subTopicTax.name;
                    if (Object.keys(questionUpdateData).length > 0) {
                        await tx.question.update({
                            where: { id: question.id },
                            data: questionUpdateData
                        });
                    }
                }
                results.push(question);
            }
            return results;
        });

        return NextResponse.json({ success: true, count: created.length, scope, downgraded });
    } catch (error: any) {
        console.error("Database Insert Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

