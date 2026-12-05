import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { draftDoubtAnswer } from '@/lib/doubt-draft';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Writes a new AI draft for one of the teacher's doubts (the first one failed, or she wants another try). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedUser(['TEACHER', 'ADMIN']);
  if ('error' in auth) return auth.error;
  const { id } = await params;
  const query = await prisma.teacherQuery.findFirst({
    where: { id, ...(auth.user.role === 'ADMIN' ? {} : { teacherId: auth.user.id }) },
    select: { id: true },
  });
  if (!query) return NextResponse.json({ error: 'Doubt not found' }, { status: 404 });
  const saved = await draftDoubtAnswer(id);
  if (!saved) return NextResponse.json({ error: 'The AI could not write a draft just now. Try again in a few minutes, or answer it yourself.' }, { status: 503 });
  const updated = await prisma.teacherQuery.findUnique({ where: { id }, select: { aiDraft: true, aiDraftProvider: true, aiDraftedAt: true } });
  return NextResponse.json(updated);
}
