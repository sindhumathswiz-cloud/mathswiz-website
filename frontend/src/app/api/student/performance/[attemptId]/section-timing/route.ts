import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { FINISHED_ATTEMPT_STATUSES } from "@/lib/analytics/attempt-status";
import { buildSectionTiming } from "@/lib/analytics/section-timing";

export const dynamic = "force-dynamic";

// Gap 2: per-section time for this attempt vs the test's topper and the cohort
// average (Sathee-style "you vs topper"). Kept as its own route so the already
// large performance/[attemptId] route is left untouched.
export async function GET(_req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const attempt = await prisma.testAttempt.findFirst({
      where: { id: attemptId, userId: session.user.id },
      select: {
        id: true,
        testId: true,
        test: {
          select: {
            sections: {
              select: { id: true, title: true, questions: { select: { questionId: true } } },
            },
          },
        },
      },
    });

    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    // Practice attempts have no test/sections to compare against.
    if (!attempt.testId || !attempt.test) return NextResponse.json({ success: true, sections: [] });

    const sections = attempt.test.sections.map((s) => ({
      id: s.id,
      title: s.title,
      questionIds: s.questions.map((q) => q.questionId),
    }));

    const cohort = await prisma.testAttempt.findMany({
      where: { testId: attempt.testId, status: { in: [...FINISHED_ATTEMPT_STATUSES] } },
      select: { id: true, totalScore: true },
    });
    const cohortIds = cohort.map((c) => c.id);
    const topperAttemptId = cohort.length
      ? cohort.reduce((best, c) => (c.totalScore > best.totalScore ? c : best)).id
      : null;

    // Include this attempt even if (unexpectedly) not finished, so the student's
    // own per-section times always resolve.
    const attemptIds = [...new Set([...cohortIds, attempt.id])];
    const responses = await prisma.testResponse.findMany({
      where: { attemptId: { in: attemptIds } },
      select: { attemptId: true, questionId: true, timeSpent: true },
    });

    const timing = buildSectionTiming(sections, responses, attempt.id, topperAttemptId, cohortIds);
    return NextResponse.json({ success: true, sections: timing, isTopper: topperAttemptId === attempt.id });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
