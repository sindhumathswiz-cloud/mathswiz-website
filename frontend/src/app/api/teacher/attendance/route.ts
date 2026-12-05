import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { recordAuditLog, requestAuditContext } from '@/lib/audit-log';
import { batchRoster, instituteName, teacherBatchIds } from '@/lib/teacher-batches';

export const dynamic = 'force-dynamic';

const STATUSES = ['PRESENT', 'ABSENT', 'LATE'] as const;
type Status = (typeof STATUSES)[number];

/**
 * GET ?batchId=           the batch's classes (latest first) with how many were marked, and each student's attendance
 * GET ?liveClassId=       one class's roster with each student's mark
 */
export async function GET(request: Request) {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const allowed = await teacherBatchIds(auth.user);
  const { searchParams } = new URL(request.url);

  const liveClassId = searchParams.get('liveClassId');
  if (liveClassId) {
    const liveClass = await prisma.liveClass.findFirst({ where: { id: liveClassId, batchId: { in: allowed } }, select: { id: true, batchId: true, title: true, startTime: true } });
    if (!liveClass) return NextResponse.json({ error: 'Class not found' }, { status: 404 });
    const [roster, records] = await Promise.all([
      batchRoster(liveClass.batchId),
      prisma.attendanceRecord.findMany({ where: { liveClassId }, select: { studentId: true, status: true } }),
    ]);
    const mark = new Map(records.map((r) => [r.studentId, r.status]));
    return NextResponse.json({ liveClass, institute: await instituteName(), students: roster.map((s) => ({ ...s, status: mark.get(s.id) ?? null })) });
  }

  const batchId = searchParams.get('batchId');
  if (!batchId || !allowed.includes(batchId)) {
    const batches = await prisma.batch.findMany({ where: { id: { in: allowed } }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
    return NextResponse.json({ batches });
  }
  const [roster, classes] = await Promise.all([
    batchRoster(batchId),
    prisma.liveClass.findMany({
      where: { batchId, startTime: { lte: new Date(Date.now() + 12 * 60 * 60 * 1000) } },
      select: { id: true, title: true, startTime: true, meetingUrl: true, _count: { select: { attendance: true } } },
      orderBy: { startTime: 'desc' },
      take: 60,
    }),
  ]);
  const records = await prisma.attendanceRecord.findMany({ where: { liveClass: { batchId } }, select: { studentId: true, status: true } });
  const byStudent = new Map<string, { attended: number; marked: number }>();
  for (const r of records) {
    const s = byStudent.get(r.studentId) ?? { attended: 0, marked: 0 };
    s.marked++;
    if (r.status !== 'ABSENT') s.attended++;
    byStudent.set(r.studentId, s);
  }
  return NextResponse.json({
    classes: classes.map((c) => ({ id: c.id, title: c.title, startTime: c.startTime, inPerson: !c.meetingUrl, marked: c._count.attendance })),
    students: roster.map((s) => ({ id: s.id, name: s.name, ...(byStudent.get(s.id) ?? { attended: 0, marked: 0 }) })),
  });
}

/** Saves one class's marks: { liveClassId, marks: [{ studentId, status: PRESENT | ABSENT | LATE }] }. */
export async function POST(request: Request) {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const allowed = await teacherBatchIds(auth.user);
  const body = await request.json().catch(() => ({}));
  const liveClass = typeof body.liveClassId === 'string'
    ? await prisma.liveClass.findFirst({ where: { id: body.liveClassId, batchId: { in: allowed } }, select: { id: true, batchId: true } })
    : null;
  if (!liveClass) return NextResponse.json({ error: 'Class not found' }, { status: 404 });

  const roster = new Set((await batchRoster(liveClass.batchId)).map((s) => s.id));
  const marks: Array<{ studentId: string; status: Status }> = (Array.isArray(body.marks) ? body.marks : [])
    .filter((m: { studentId?: unknown; status?: unknown }) => typeof m?.studentId === 'string' && roster.has(m.studentId) && STATUSES.includes(m.status as Status));
  if (marks.length === 0) return NextResponse.json({ error: 'Mark at least one student.' }, { status: 400 });

  await prisma.$transaction(marks.map((m) => prisma.attendanceRecord.upsert({
    where: { liveClassId_studentId: { liveClassId: liveClass.id, studentId: m.studentId } },
    create: { liveClassId: liveClass.id, studentId: m.studentId, status: m.status, isManualOverride: true },
    update: { status: m.status, isManualOverride: true },
  })));
  await recordAuditLog({
    actorId: auth.user.id, actorRole: auth.user.role, action: 'ATTENDANCE_MARKED', entityType: 'LiveClass', entityId: liveClass.id,
    metadata: { marked: marks.length, absent: marks.filter((m) => m.status === 'ABSENT').length }, ...requestAuditContext(request),
  });
  return NextResponse.json({ saved: marks.length });
}

/** Adds a class taught in person, so its attendance can be taken: { batchId, title, date (YYYY-MM-DD), time (HH:MM) }. */
export async function PUT(request: Request) {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const allowed = await teacherBatchIds(auth.user);
  const body = await request.json().catch(() => ({}));
  if (typeof body.batchId !== 'string' || !allowed.includes(body.batchId)) return NextResponse.json({ error: 'Choose one of your batches.' }, { status: 400 });
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : 'Class';
  if (typeof body.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) return NextResponse.json({ error: 'Choose the date.' }, { status: 400 });
  const time = typeof body.time === 'string' && /^\d{2}:\d{2}$/.test(body.time) ? body.time : '10:00';
  const start = new Date(`${body.date}T${time}:00+05:30`);
  if (Number.isNaN(start.getTime())) return NextResponse.json({ error: 'That date or time is not valid.' }, { status: 400 });

  const created = await prisma.liveClass.create({
    data: { batchId: body.batchId, title, startTime: start, endTime: new Date(start.getTime() + 60 * 60 * 1000), meetingUrl: '' },
    select: { id: true, title: true, startTime: true },
  });
  return NextResponse.json({ liveClass: created }, { status: 201 });
}
