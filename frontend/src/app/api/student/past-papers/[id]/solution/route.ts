import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isPremiumSubscription } from '@/lib/subscription';
import { bankSolution } from '@/lib/past-paper-bank';

export const dynamic = 'force-dynamic';

/** The answer and solution of one past-paper question, shown when the student asks for it. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedUser(['STUDENT']);
  if ('error' in auth) return auth.error;
  const { id } = await params;
  const student = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { subscription: true } });
  const solution = await bankSolution(id, isPremiumSubscription(student?.subscription));
  if (!solution) return NextResponse.json({ error: 'Question not found' }, { status: 404 });
  return NextResponse.json({ correctAnswer: solution.correctAnswer, explanation: solution.explanation });
}
