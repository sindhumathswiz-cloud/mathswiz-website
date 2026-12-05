import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { groupLectures } from '@/lib/lecture-library';

export const dynamic = 'force-dynamic';

/** The recorded classes of the student's batches, grouped by chapter. Hidden recordings are left out. */
export async function GET() {
  const auth = await getAuthenticatedUser(['STUDENT']);
  if ('error' in auth) return auth.error;
  const [student, enrollments] = await Promise.all([
    prisma.user.findUnique({ where: { id: auth.user.id }, select: { class: true } }),
    prisma.batchEnrollment.findMany({ where: { studentId: auth.user.id, status: 'APPROVED' }, select: { batchId: true } }),
  ]);
  const batchIds = enrollments.map((e) => e.batchId);
  if (batchIds.length === 0) return NextResponse.json({ groups: [], total: 0 });

  const classes = await prisma.liveClass.findMany({
    where: { batchId: { in: batchIds }, recordingUrl: { not: null }, recordingHidden: false, startTime: { lte: new Date() } },
    select: { id: true, title: true, startTime: true, recordingUrl: true, chapter: true, batch: { select: { name: true } } },
    orderBy: { startTime: 'asc' },
  });
  const lectures = classes
    .filter((c) => c.recordingUrl)
    .map((c) => ({ id: c.id, title: c.title, startTime: c.startTime, recordingUrl: c.recordingUrl!, chapter: c.chapter, batchName: c.batch.name }));
  return NextResponse.json({ groups: groupLectures(lectures, student?.class), total: lectures.length });
}
