import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isMistakeType } from '@/lib/mistake-types';

export const dynamic = 'force-dynamic';

/** The student records why they got a question wrong (or clears it): { responseId, mistakeType | null }. */
export async function PATCH(request: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const auth = await getAuthenticatedUser(['STUDENT']);
  if ('error' in auth) return auth.error;
  const { attemptId } = await params;
  const body = await request.json().catch(() => ({}));
  const responseId = typeof body.responseId === 'string' ? body.responseId : '';
  const mistakeType = body.mistakeType === null ? null : isMistakeType(body.mistakeType) ? body.mistakeType : undefined;
  if (!responseId || mistakeType === undefined) return NextResponse.json({ error: 'responseId and a known mistakeType (or null) are required' }, { status: 400 });

  const response = await prisma.testResponse.findFirst({
    where: { id: responseId, attemptId, attempt: { userId: auth.user.id, status: { in: ['SUBMITTED', 'AUTO_SUBMITTED', 'COMPLETED'] } } },
    select: { id: true, isCorrect: true },
  });
  if (!response) return NextResponse.json({ error: 'Answer not found' }, { status: 404 });
  if (response.isCorrect) return NextResponse.json({ error: 'That answer was right.' }, { status: 409 });

  await prisma.testResponse.update({ where: { id: responseId }, data: { mistakeType } });
  return NextResponse.json({ responseId, mistakeType });
}
