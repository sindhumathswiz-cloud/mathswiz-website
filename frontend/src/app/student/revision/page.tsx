import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { BookMarked, ChevronRight } from 'lucide-react';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { isPremiumSubscription } from '@/lib/subscription';
import { PremiumFeatureNotice } from '@/components/PremiumAccess';
import { loadRevisionChapters } from '@/lib/student-revision';
import { KIND_LABEL, REVISION_KINDS } from '@/lib/revision-content';
import { EmptyState, PANEL, Screen, ScreenHeader, TAG } from '../_components/screen';

export const dynamic = 'force-dynamic';

export default async function StudentRevisionPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'STUDENT') redirect('/login');

  const student = await prisma.user.findUnique({ where: { id: session.user.id }, select: { subscription: true, class: true } });
  // Free students get the notice only: nothing about the content is fetched for them.
  const premium = isPremiumSubscription(student?.subscription);
  const chapters = premium ? await loadRevisionChapters(student?.class) : [];

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="Revision sheets"
        description="Definitions, theorems and formulas for each chapter, taken straight from your book. Look them over before a chapter test."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
      />

        {!premium ? (
          <PremiumFeatureNotice title="Chapter revision sheets" description="Definitions, theorem statements and formula sheets for every chapter, with flashcards to practise them before a chapter test." />
        ) : chapters.length === 0 ? (
          <EmptyState
            icon={BookMarked}
            title={`No revision sheets are ready for ${student?.class ?? 'your class'} yet.`}
            detail="They appear here as each chapter is reviewed and approved."
          />
        ) : (
          <ul className={`${PANEL} divide-y divide-border-subtle overflow-hidden`}>
            {chapters.map((chapter) => (
              <li key={chapter.chapterId}>
                <Link href={`/student/revision/${chapter.chapterId}`} className="flex items-center gap-4 px-5 py-4 transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus active:bg-border-subtle sm:px-6">
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-foreground">{chapter.chapterNumber ? `${chapter.chapterNumber}. ` : ''}{chapter.name}</span>
                    <span className="mt-0.5 block text-sm text-muted-ink">
                      {chapter.bookTitle}: {REVISION_KINDS.filter((kind) => chapter.byKind[kind]).map((kind) => `${chapter.byKind[kind]} ${KIND_LABEL[kind].toLowerCase()}`).join(', ')}
                    </span>
                  </span>
                  <span className={`${TAG} shrink-0 tabular-nums`}>{chapter.total} items</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-ink" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
    </Screen>
  );
}
