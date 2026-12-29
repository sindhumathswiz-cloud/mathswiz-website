import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth-server";
import { bucketDailyActive, rollupActive, bucketMonthlyRevenue } from "@/lib/analytics/engagement-trends";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

// Gap 6: admin engagement over time (daily-active students + DAU/WAU/MAU) and
// monthly revenue -- the dashboard otherwise shows only point-in-time totals.
export async function GET() {
  const auth = await getAuthenticatedUser(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * DAY_MS);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [recentAttempts, payments] = await Promise.all([
    prisma.testAttempt.findMany({
      where: { startTime: { gte: thirtyDaysAgo }, user: { role: "STUDENT" } },
      select: { userId: true, startTime: true },
    }),
    prisma.paymentRecord.findMany({
      where: { status: "PAID", paidAt: { gte: sixMonthsAgo } },
      select: { amount: true, paidAt: true, createdAt: true },
    }),
  ]);

  const activeEvents = recentAttempts.map((a) => ({ at: a.startTime, userId: a.userId }));

  return NextResponse.json({
    dailyActive: bucketDailyActive(activeEvents, 30, now),
    rollup: rollupActive(activeEvents, now),
    monthlyRevenue: bucketMonthlyRevenue(
      payments.map((p) => ({ at: p.paidAt ?? p.createdAt, amount: p.amount })),
      6,
      now,
    ),
  });
}
