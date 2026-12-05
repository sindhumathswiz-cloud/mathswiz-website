import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isPremiumSubscription } from '@/lib/subscription';
import { buildSelfMadeTest } from '@/lib/past-paper-bank';

export const dynamic = 'force-dynamic';

/** "Make my own test": builds a timed test from the past-paper bank for the signed-in student. */
export async function POST(request: Request) {
  const auth = await getAuthenticatedUser(['STUDENT']);
  if ('error' in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const student = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { subscription: true, class: true } });

  const result = await buildSelfMadeTest(auth.user.id, student?.class ?? null, isPremiumSubscription(student?.subscription), {
    exam: typeof body.exam === 'string' ? body.exam : '',
    years: Array.isArray(body.years) ? body.years.map(Number).filter((y: number) => Number.isInteger(y)) : [],
    chapters: Array.isArray(body.chapters) ? body.chapters.filter((c: unknown): c is string => typeof c === 'string' && c.length > 0) : [],
    count: Number(body.count),
    includeWritten: body.includeWritten === true,
    durationMinutes: body.durationMinutes == null ? null : Number(body.durationMinutes),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ testId: result.testId, questionCount: result.questionCount }, { status: 201 });
}
