import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { batchRoster, instituteName, teacherBatchIds } from '@/lib/teacher-batches';
import { dueState, summariseDues } from '@/lib/fee-dues';

export const dynamic = 'force-dynamic';

const HOUR = 60 * 60 * 1000;

/**
 * Everything the teacher may want to send a WhatsApp reminder about, with the people and numbers:
 * classes in the next day and a half, tests and homework due in the next three days, fees still due (per student,
 * with totals per batch), and students marked absent today. The client turns each into a one-tap WhatsApp link.
 */
export async function GET() {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const batchIds = await teacherBatchIds(auth.user);
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const [batches, classes, assignments, enrollments, absences] = await Promise.all([
    prisma.batch.findMany({ where: { id: { in: batchIds } }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.liveClass.findMany({
      where: { batchId: { in: batchIds }, startTime: { gte: now, lte: new Date(now.getTime() + 36 * HOUR) } },
      select: { id: true, batchId: true, title: true, startTime: true, meetingUrl: true },
      orderBy: { startTime: 'asc' },
    }),
    prisma.testAssignment.findMany({
      where: { batchId: { in: batchIds }, deadline: { gte: now, lte: new Date(now.getTime() + 72 * HOUR) } },
      select: { id: true, batchId: true, deadline: true, kind: true, test: { select: { title: true } } },
      orderBy: { deadline: 'asc' },
    }),
    prisma.batchEnrollment.findMany({
      where: { batchId: { in: batchIds }, status: 'APPROVED' },
      select: { batchId: true, studentId: true, payments: { select: { id: true, amount: true, status: true, dueDate: true, description: true } } },
    }),
    prisma.attendanceRecord.findMany({
      where: { status: 'ABSENT', liveClass: { batchId: { in: batchIds }, startTime: { gte: startOfToday, lte: now } } },
      select: { studentId: true, liveClass: { select: { id: true, batchId: true, title: true, startTime: true } } },
    }),
  ]);

  const rosters = new Map(await Promise.all(batchIds.map(async (id) => [id, await batchRoster(id)] as const)));
  const person = (batchId: string, studentId: string) => rosters.get(batchId)?.find((s) => s.id === studentId) ?? null;
  const batchName = new Map(batches.map((b) => [b.id, b.name]));

  const fees = enrollments
    .map((e) => {
      const summary = summariseDues(e.payments, now);
      const student = person(e.batchId, e.studentId);
      const overdueRecords = e.payments.filter((p) => dueState(p, now) === 'OVERDUE');
      return student && (summary.overdue > 0 || summary.dueSoon > 0 || summary.toConfirm > 0)
        ? { batchId: e.batchId, batchName: batchName.get(e.batchId), student, ...summary, overdueCount: overdueRecords.length }
        : null;
    })
    .filter((f): f is NonNullable<typeof f> => f != null)
    .sort((a, b) => b.overdue - a.overdue || b.dueSoon - a.dueSoon);

  const feeTotals = batches.map((b) => {
    const rows = enrollments.filter((e) => e.batchId === b.id).map((e) => summariseDues(e.payments, now));
    return {
      batchId: b.id, batchName: b.name,
      overdue: rows.reduce((s, r) => s + r.overdue, 0),
      dueSoon: rows.reduce((s, r) => s + r.dueSoon, 0),
      toConfirm: rows.reduce((s, r) => s + r.toConfirm, 0),
      studentsWithFees: enrollments.filter((e) => e.batchId === b.id && e.payments.length > 0).length,
      students: enrollments.filter((e) => e.batchId === b.id).length,
    };
  });

  return NextResponse.json({
    institute: await instituteName(),
    classes: classes.map((c) => ({ ...c, batchName: batchName.get(c.batchId), joinUrl: c.meetingUrl || null })),
    tests: assignments.map((a) => ({ id: a.id, batchId: a.batchId, batchName: a.batchId ? batchName.get(a.batchId) : null, title: a.test.title, deadline: a.deadline, homework: a.kind === 'HOMEWORK' })),
    fees,
    feeTotals,
    absences: absences
      .map((a) => ({ liveClass: a.liveClass, batchName: batchName.get(a.liveClass.batchId), student: person(a.liveClass.batchId, a.studentId) }))
      .filter((a) => a.student),
  });
}
