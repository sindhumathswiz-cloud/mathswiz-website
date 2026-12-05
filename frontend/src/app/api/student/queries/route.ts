import { NextResponse, after } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth-server";
import { MAX_IMAGE_BYTES, sniffImageType } from "@/lib/answer-images";
import { draftDoubtAnswer } from "@/lib/doubt-draft";

export const dynamic = 'force-dynamic';

const MAX_DOUBT_CHARS = 2000;
/** A student may send this many doubts a day. */
const DAILY_DOUBT_LIMIT = 30;

const doubtImageUrl = (id: string) => `/api/doubt-images/${id}`;

/**
 * A student sends a doubt to their batch teacher, about a question in the app or on its own, with an optional photo
 * (multipart form: content, questionId?, photo?). The AI then drafts an answer for the teacher to check: the student
 * sees only the teacher's reply.
 */
export async function POST(req: Request) {
    const auth = await getAuthenticatedUser(["STUDENT"]);
    if ("error" in auth) return auth.error;
    const studentId = auth.user.id;

    let content = "";
    let questionId: string | null = null;
    let photo: Blob | null = null;
    if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
        const form = await req.formData().catch(() => null);
        content = String(form?.get("content") ?? "");
        questionId = (form?.get("questionId") as string) || null;
        const file = form?.get("photo");
        photo = file && typeof file !== "string" && (file as Blob).size > 0 ? (file as Blob) : null;
    } else {
        const body = await req.json().catch(() => ({}));
        content = typeof body.content === "string" ? body.content : "";
        questionId = typeof body.questionId === "string" ? body.questionId : null;
    }
    content = content.trim().slice(0, MAX_DOUBT_CHARS);
    if (!content && !photo) return NextResponse.json({ error: "Write your doubt, or attach a photo of it." }, { status: 400 });

    const enrollment = await prisma.batchEnrollment.findFirst({
        where: { studentId, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        select: { batch: { select: { teacherId: true } } },
    });
    if (!enrollment?.batch?.teacherId) {
        return NextResponse.json({ error: "Join your batch first: doubts go to your batch teacher." }, { status: 400 });
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await prisma.teacherQuery.count({ where: { studentId, createdAt: { gte: since } } });
    if (recent >= DAILY_DOUBT_LIMIT) return NextResponse.json({ error: `You can send ${DAILY_DOUBT_LIMIT} doubts a day. Try again tomorrow.` }, { status: 429 });

    if (questionId) {
        const exists = await prisma.question.findUnique({ where: { id: questionId }, select: { id: true } });
        if (!exists) questionId = null;
    }

    let imageUrl: string | null = null;
    if (photo) {
        if (photo.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "That photo is too large. Take it again at a lower resolution." }, { status: 413 });
        const bytes = Buffer.from(await photo.arrayBuffer());
        const mimeType = sniffImageType(bytes);
        if (!mimeType) return NextResponse.json({ error: "Only JPEG, PNG or WebP photos are accepted." }, { status: 415 });
        const image = await prisma.doubtImage.create({ data: { userId: studentId, mimeType, size: bytes.length, bytes }, select: { id: true } });
        imageUrl = doubtImageUrl(image.id);
    }

    const query = await prisma.teacherQuery.create({
        data: {
            studentId,
            teacherId: enrollment.batch.teacherId,
            questionId,
            content: content || "(See the attached photo.)",
            imageUrl,
        },
        select: { id: true, createdAt: true },
    });

    // The draft is written after the student has their answer back, so sending never waits on the AI.
    after(() => draftDoubtAnswer(query.id));

    return NextResponse.json({ success: true, id: query.id }, { status: 201 });
}

/** The student's own doubts with the teacher's replies. The AI draft is never included: it is for the teacher. */
export async function GET() {
    const auth = await getAuthenticatedUser(["STUDENT"]);
    if ("error" in auth) return auth.error;
    const queries = await prisma.teacherQuery.findMany({
        where: { studentId: auth.user.id },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
            id: true, content: true, imageUrl: true, status: true, createdAt: true, questionId: true,
            teacher: { select: { firstName: true, lastName: true } },
            replies: { orderBy: { createdAt: "asc" }, select: { id: true, content: true, imageUrl: true, createdAt: true, senderId: true, sender: { select: { firstName: true, role: true } } } },
        },
    });
    const questionIds = [...new Set(queries.map((q) => q.questionId).filter((id): id is string => Boolean(id)))];
    const questions = questionIds.length
        ? await prisma.question.findMany({ where: { id: { in: questionIds } }, select: { id: true, content: true, paperExam: true, paperYear: true, topic: true } })
        : [];
    const byId = new Map(questions.map((q) => [q.id, q]));
    return NextResponse.json({
        queries: queries.map((q) => ({ ...q, question: q.questionId ? byId.get(q.questionId) ?? null : null })),
    });
}
