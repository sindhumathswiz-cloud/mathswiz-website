import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { FINISHED_ATTEMPT_STATUSES } from "@/lib/analytics/attempt-status";
import { buildScoreTrend } from "@/lib/analytics/score-trend";

export const dynamic = "force-dynamic";

// Gap 1: the signed-in student's score + accuracy across every finished attempt,
// oldest first -- a single term-long line, which neither the per-attempt page
// nor the mock-only trend provides.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const attempts = await prisma.testAttempt.findMany({
      where: { userId: session.user.id, status: { in: [...FINISHED_ATTEMPT_STATUSES] } },
      select: {
        startTime: true,
        endTime: true,
        totalScore: true,
        totalCorrect: true,
        totalIncorrect: true,
        test: { select: { title: true, totalMarks: true } },
      },
      orderBy: { endTime: "asc" },
    });

    const trend = buildScoreTrend(
      attempts.map((a) => ({
        startTime: a.startTime,
        endTime: a.endTime,
        totalScore: a.totalScore,
        totalCorrect: a.totalCorrect,
        totalIncorrect: a.totalIncorrect,
        testTitle: a.test?.title ?? null,
        totalMarks: a.test?.totalMarks ?? null,
      })),
    );

    return NextResponse.json({ success: true, trend });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
