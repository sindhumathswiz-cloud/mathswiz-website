import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isPremiumSubscription } from '@/lib/subscription';
import { bankFacets, bankPage, PAGE_SIZE, type BankFilters } from '@/lib/past-paper-bank';

export const dynamic = 'force-dynamic';

/** Read ?exam=, ?year= (repeatable), ?chapter= (repeatable) from a request. */
function filtersFrom(searchParams: URLSearchParams): BankFilters {
  return {
    exam: searchParams.get('exam') || null,
    years: searchParams.getAll('year').map(Number).filter((y) => Number.isInteger(y)),
    chapters: searchParams.getAll('chapter').filter(Boolean),
  };
}

/** The past-paper bank: filter counts and one page of questions (no answers: those come from /[id]/solution). */
export async function GET(request: Request) {
  const auth = await getAuthenticatedUser(['STUDENT']);
  if ('error' in auth) return auth.error;
  const student = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { subscription: true } });
  const isPremium = isPremiumSubscription(student?.subscription);

  const { searchParams } = new URL(request.url);
  const filters = filtersFrom(searchParams);
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [facets, list] = await Promise.all([bankFacets(filters, isPremium), bankPage(filters, isPremium, page)]);
  return NextResponse.json({ facets, ...list, page, pageSize: PAGE_SIZE, isPremium });
}
