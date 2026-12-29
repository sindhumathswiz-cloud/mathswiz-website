import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth-server";
import { FINISHED_ATTEMPT_STATUSES } from "@/lib/analytics/attempt-status";
import { buildItemAnalysis } from "@/lib/analytics/item-analysis";

export const dynamic = "force-dynamic";

// Gap 5: per-question difficulty index + discrimination over finished attempts.
// Teacher sees their own tests; admin sees all. ?testId= narrows to one test;
// ?minAttempts= overrides the sample-size floor (default 5, sensible for this scale).
export async function GET(req: Request) {
  const auth = await getAuthenticatedUser(["TEACHER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const testId = searchParams.get("testId");
  const minAttempts = Number(searchParams.get("minAttempts")) || 5;

  const ownScope = auth.user.role === "ADMIN" ? {} : { createdById: auth.user.id };
  // testId must still obey the teacher's own-tests scope, or it becomes an IDOR.
  const testWhere = testId ? { id: testId, ...ownScope } : ownScope;

  const tests = await prisma.test.findMany({ where: testWhere, select: { id: true } });
  const testIds = tests.map((t) => t.id);
  if (testIds.length === 0) return NextResponse.json({ items: [] });

  const attempts = await prisma.testAttempt.findMany({
    where: { testId: { in: testIds }, status: { in: [...FINISHED_ATTEMPT_STATUSES] } },
    select: { id: true, totalScore: true },
  });
  const attemptIds = attempts.map((a) => a.id);
  if (attemptIds.length === 0) return NextResponse.json({ items: [] });

  const responses = await prisma.testResponse.findMany({
    where: { attemptId: { in: attemptIds } },
    select: { questionId: true, attemptId: true, isCorrect: true },
  });

  const stats = buildItemAnalysis(
    responses.map((r) => ({ questionId: r.questionId, attemptId: r.attemptId, isCorrect: r.isCorrect })),
    attempts.map((a) => ({ attemptId: a.id, score: a.totalScore })),
    minAttempts,
  );

  const questions = stats.length
    ? await prisma.question.findMany({
        where: { id: { in: stats.map((s) => s.questionId) } },
        select: { id: true, content: true, topic: true, subject: true, difficulty: true, type: true },
      })
    : [];
  const questionById = new Map(questions.map((q) => [q.id, q]));

  const items = stats.map((s) => ({ ...s, question: questionById.get(s.questionId) ?? null }));
  return NextResponse.json({ items });
}
