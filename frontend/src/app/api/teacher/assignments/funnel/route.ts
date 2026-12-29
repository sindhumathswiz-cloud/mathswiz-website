import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth-server";
import { FINISHED_ATTEMPT_STATUSES } from "@/lib/analytics/attempt-status";
import { buildAssignmentFunnel } from "@/lib/analytics/assignment-funnel";

export const dynamic = "force-dynamic";

const FINISHED = new Set<string>(FINISHED_ATTEMPT_STATUSES);

function getSet(map: Map<string, Set<string>>, key: string) {
  let set = map.get(key);
  if (!set) {
    set = new Set<string>();
    map.set(key, set);
  }
  return set;
}

// Gap 4: assignment completion funnel -- assigned -> started -> submitted
// (-> graded for homework). Teacher sees their own batches/tests; admin sees all.
export async function GET() {
  const auth = await getAuthenticatedUser(["TEACHER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const scope =
    auth.user.role === "ADMIN"
      ? {}
      : { OR: [{ test: { createdById: auth.user.id } }, { batch: { teacherId: auth.user.id } }] };

  const assignments = await prisma.testAssignment.findMany({
    where: scope,
    select: {
      id: true,
      testId: true,
      batchId: true,
      studentId: true,
      kind: true,
      deadline: true,
      test: { select: { title: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  if (assignments.length === 0) return NextResponse.json({ funnels: [] });

  const batchIds = [...new Set(assignments.map((a) => a.batchId).filter((b): b is string => !!b))];
  const testIds = [...new Set(assignments.map((a) => a.testId))];
  const homeworkTestIds = [...new Set(assignments.filter((a) => a.kind === "HOMEWORK").map((a) => a.testId))];

  const [enrollments, attempts, reviewed] = await Promise.all([
    batchIds.length
      ? prisma.batchEnrollment.findMany({
          where: { batchId: { in: batchIds }, status: "APPROVED" },
          select: { batchId: true, studentId: true },
        })
      : Promise.resolve([] as { batchId: string; studentId: string }[]),
    prisma.testAttempt.findMany({
      where: { testId: { in: testIds } },
      select: { testId: true, userId: true, status: true },
    }),
    homeworkTestIds.length
      ? prisma.testResponse.findMany({
          where: { reviewStatus: "REVIEWED", attempt: { testId: { in: homeworkTestIds } } },
          select: { attempt: { select: { testId: true, userId: true } } },
        })
      : Promise.resolve([] as { attempt: { testId: string | null; userId: string } }[]),
  ]);

  const studentsByBatch = new Map<string, string[]>();
  for (const e of enrollments) {
    const list = studentsByBatch.get(e.batchId) ?? [];
    list.push(e.studentId);
    studentsByBatch.set(e.batchId, list);
  }

  const startedByTest = new Map<string, Set<string>>();
  const submittedByTest = new Map<string, Set<string>>();
  for (const a of attempts) {
    if (!a.testId) continue;
    getSet(startedByTest, a.testId).add(a.userId);
    if (FINISHED.has(a.status)) getSet(submittedByTest, a.testId).add(a.userId);
  }

  const gradedByTest = new Map<string, Set<string>>();
  for (const r of reviewed) {
    if (r.attempt.testId) getSet(gradedByTest, r.attempt.testId).add(r.attempt.userId);
  }

  const funnels = assignments.map((a) => {
    const assigned = a.studentId
      ? [a.studentId]
      : a.batchId
        ? studentsByBatch.get(a.batchId) ?? []
        : [];
    return {
      assignmentId: a.id,
      testTitle: a.test?.title ?? "Test",
      kind: a.kind,
      deadline: a.deadline,
      ...buildAssignmentFunnel({
        assigned,
        startedStudentIds: startedByTest.get(a.testId) ?? new Set(),
        submittedStudentIds: submittedByTest.get(a.testId) ?? new Set(),
        gradedStudentIds: gradedByTest.get(a.testId) ?? new Set(),
        kind: a.kind as "TEST" | "HOMEWORK",
      }),
    };
  });

  return NextResponse.json({ funnels });
}
