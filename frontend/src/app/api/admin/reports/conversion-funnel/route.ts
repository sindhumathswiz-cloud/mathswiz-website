import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth-server";
import { buildConversionFunnel } from "@/lib/analytics/conversion-funnel";

export const dynamic = "force-dynamic";

// Gap 7: lead -> enrolled -> paid conversion funnel. Lead and User/Payment are
// not FK-linked, so these are stage counts, not per-lead tracking.
export async function GET() {
  const auth = await getAuthenticatedUser(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const [totalLeads, convertedLeads, approvedEnrollments, paidEnrollments] = await Promise.all([
    prisma.lead.count(),
    prisma.lead.count({ where: { status: "CONVERTED" } }),
    prisma.batchEnrollment.findMany({ where: { status: "APPROVED" }, select: { studentId: true } }),
    prisma.batchEnrollment.findMany({
      where: { status: "APPROVED", payments: { some: { status: "PAID" } } },
      select: { studentId: true },
    }),
  ]);

  const enrolledStudents = new Set(approvedEnrollments.map((e) => e.studentId)).size;
  const paidStudents = new Set(paidEnrollments.map((e) => e.studentId)).size;

  const funnel = buildConversionFunnel([
    { stage: "Leads", count: totalLeads },
    { stage: "Enrolled", count: enrolledStudents },
    { stage: "Paid", count: paidStudents },
  ]);

  return NextResponse.json({ funnel, convertedLeads });
}
