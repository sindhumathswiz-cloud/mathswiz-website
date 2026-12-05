import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { recordAuditLog, requestAuditContext } from '@/lib/audit-log';
import { canonicalChapters } from '@/lib/chapter-classifier';

export const dynamic = 'force-dynamic';

const MAX_CHAPTER_CHARS = 120;

function batchScope(user: { id: string; role: string }) {
  return user.role === 'ADMIN' ? {} : { teacherId: user.id };
}

function classOfBatch(name: string): string {
  return /^\s*XII\b/i.test(name) || /\b12\b/.test(name) ? 'Class 12' : /^\s*XI\b/i.test(name) || /\b11\b/.test(name) ? 'Class 11' : 'Class 12';
}

/** The teacher's past classes (newest first) for filing recordings by chapter, with each batch's chapter list. */
export async function GET() {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const batches = await prisma.batch.findMany({
    where: auth.user.role === 'ADMIN' ? { NOT: { name: { startsWith: 'E2E' } } } : { teacherId: auth.user.id },
    select: { id: true, name: true, class: true },
    orderBy: { name: 'asc' },
  });
  const classes = await prisma.liveClass.findMany({
    where: { batchId: { in: batches.map((b) => b.id) }, startTime: { lte: new Date() } },
    select: { id: true, batchId: true, title: true, startTime: true, recordingUrl: true, chapter: true, recordingHidden: true },
    orderBy: { startTime: 'desc' },
    take: 300,
  });
  return NextResponse.json({
    batches: batches.map((b) => ({ ...b, chapters: canonicalChapters(b.class || classOfBatch(b.name)) })),
    classes,
  });
}

/** Files one class: { id, chapter?, recordingHidden?, recordingUrl? }. */
export async function PATCH(request: Request) {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  if (typeof body.id !== 'string') return NextResponse.json({ error: 'id is required' }, { status: 400 });
  const liveClass = await prisma.liveClass.findFirst({ where: { id: body.id, batch: batchScope(auth.user) }, select: { id: true } });
  if (!liveClass) return NextResponse.json({ error: 'Class not found' }, { status: 404 });

  const data: { chapter?: string | null; recordingHidden?: boolean; recordingUrl?: string | null } = {};
  if (body.chapter !== undefined) data.chapter = typeof body.chapter === 'string' && body.chapter.trim() ? body.chapter.trim().slice(0, MAX_CHAPTER_CHARS) : null;
  if (typeof body.recordingHidden === 'boolean') data.recordingHidden = body.recordingHidden;
  if (body.recordingUrl !== undefined) {
    if (body.recordingUrl === null || body.recordingUrl === '') data.recordingUrl = null;
    else if (typeof body.recordingUrl === 'string' && /^https:\/\//.test(body.recordingUrl.trim())) data.recordingUrl = body.recordingUrl.trim();
    else return NextResponse.json({ error: 'A recording link must start with https://' }, { status: 400 });
  }
  const updated = await prisma.liveClass.update({ where: { id: body.id }, data, select: { id: true, chapter: true, recordingHidden: true, recordingUrl: true } });
  return NextResponse.json({ liveClass: updated });
}

/**
 * Adds a recording that isn't on a Teams class (a class taught in person and recorded, a revision video):
 * { batchId, title, date (YYYY-MM-DD), recordingUrl, chapter? }.
 */
export async function POST(request: Request) {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const batch = typeof body.batchId === 'string'
    ? await prisma.batch.findFirst({ where: { id: body.batchId, ...batchScope(auth.user) }, select: { id: true } })
    : null;
  if (!batch) return NextResponse.json({ error: 'Choose one of your batches.' }, { status: 400 });
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
  if (!title) return NextResponse.json({ error: 'Give the recording a title.' }, { status: 400 });
  const url = typeof body.recordingUrl === 'string' ? body.recordingUrl.trim() : '';
  if (!/^https:\/\//.test(url)) return NextResponse.json({ error: 'Paste the recording link (it starts with https://).' }, { status: 400 });
  const date = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? new Date(`${body.date}T10:00:00+05:30`) : new Date();
  if (date.getTime() > Date.now()) return NextResponse.json({ error: 'The date can\'t be in the future.' }, { status: 400 });

  const created = await prisma.liveClass.create({
    data: {
      batchId: batch.id,
      title,
      startTime: date,
      endTime: date,
      // Not a Teams meeting: there is nothing to join, only the recording.
      meetingUrl: '',
      recordingUrl: url,
      chapter: typeof body.chapter === 'string' && body.chapter.trim() ? body.chapter.trim().slice(0, MAX_CHAPTER_CHARS) : null,
    },
    select: { id: true, batchId: true, title: true, startTime: true, recordingUrl: true, chapter: true, recordingHidden: true },
  });
  await recordAuditLog({
    actorId: auth.user.id, actorRole: auth.user.role, action: 'LECTURE_RECORDING_ADDED', entityType: 'LiveClass', entityId: created.id,
    metadata: { batchId: batch.id, title }, ...requestAuditContext(request),
  });
  return NextResponse.json({ liveClass: created }, { status: 201 });
}
