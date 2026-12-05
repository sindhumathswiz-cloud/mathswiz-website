import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { recordAuditLog, requestAuditContext } from '@/lib/audit-log';
import { parseCurve } from '@/lib/percentile';
import { PAPER_EXAMS } from '@/lib/past-paper';

export const dynamic = 'force-dynamic';

/** Marks-to-percentile tables an admin entered from published sources (estimates shown on test results). */
export async function GET() {
  const auth = await getAuthenticatedUser(['ADMIN']);
  if ('error' in auth) return auth.error;
  const tables = await prisma.percentileTable.findMany({ orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }] });
  return NextResponse.json({ tables });
}

/** Adds a table: { exam, label, maxMarks, points: [{marks, percentile}], sourceName, sourceUrl? }. */
export async function POST(request: Request) {
  const auth = await getAuthenticatedUser(['ADMIN']);
  if ('error' in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const exam = String(body.exam ?? '');
  const label = String(body.label ?? '').trim();
  const sourceName = String(body.sourceName ?? '').trim();
  const sourceUrl = typeof body.sourceUrl === 'string' && /^https?:\/\//.test(body.sourceUrl.trim()) ? body.sourceUrl.trim() : null;
  const maxMarks = Number(body.maxMarks);
  const points = parseCurve(body.points);

  if (!PAPER_EXAMS.includes(exam as never)) return NextResponse.json({ error: 'Choose the exam.' }, { status: 400 });
  if (!label) return NextResponse.json({ error: 'Give the table a name, for example "JEE Main 2026 (January)".' }, { status: 400 });
  if (!sourceName) return NextResponse.json({ error: 'Name where the figures come from, so students can see it.' }, { status: 400 });
  if (!(maxMarks > 0)) return NextResponse.json({ error: 'Enter the full marks of the paper the table is for.' }, { status: 400 });
  if (points.length < 2) return NextResponse.json({ error: 'Enter at least two rows of marks and percentile.' }, { status: 400 });
  if (points.some((p) => p.marks > maxMarks)) return NextResponse.json({ error: 'A row has more marks than the paper\'s full marks.' }, { status: 400 });

  const table = await prisma.percentileTable.create({
    data: { exam, label, maxMarks, points: points as unknown as Prisma.InputJsonValue, sourceName, sourceUrl, createdById: auth.user.id },
  });
  await recordAuditLog({
    actorId: auth.user.id, actorRole: 'ADMIN', action: 'PERCENTILE_TABLE_ADDED', entityType: 'PercentileTable', entityId: table.id,
    metadata: { exam, label, sourceName, sourceUrl, rows: points.length },
    ...requestAuditContext(request),
  });
  return NextResponse.json({ table }, { status: 201 });
}

/** Turns a table on or off: { id, isActive }. Tables are never deleted, so a past estimate can be traced. */
export async function PATCH(request: Request) {
  const auth = await getAuthenticatedUser(['ADMIN']);
  if ('error' in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  if (typeof body.id !== 'string' || typeof body.isActive !== 'boolean') return NextResponse.json({ error: 'id and isActive are required' }, { status: 400 });
  const table = await prisma.percentileTable.update({ where: { id: body.id }, data: { isActive: body.isActive } }).catch(() => null);
  if (!table) return NextResponse.json({ error: 'Table not found' }, { status: 404 });
  await recordAuditLog({
    actorId: auth.user.id, actorRole: 'ADMIN', action: body.isActive ? 'PERCENTILE_TABLE_ENABLED' : 'PERCENTILE_TABLE_DISABLED', entityType: 'PercentileTable', entityId: table.id,
    ...requestAuditContext(request),
  });
  return NextResponse.json({ table });
}
