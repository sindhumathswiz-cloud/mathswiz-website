import { notFound, redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { isPremiumSubscription } from '@/lib/subscription';
import { PremiumFeatureNotice } from '@/components/PremiumAccess';
import { loadRevisionSheet } from '@/lib/student-revision';
import RevisionSheetClient from './RevisionSheetClient';
import { Screen, ScreenHeader } from '../../_components/screen';

export const dynamic = 'force-dynamic';

export default async function StudentRevisionSheetPage({ params }: { params: Promise<{ chapterId: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'STUDENT') redirect('/login');
  const { chapterId } = await params;

  const student = await prisma.user.findUnique({ where: { id: session.user.id }, select: { subscription: true, class: true } });
  if (!isPremiumSubscription(student?.subscription)) {
    return (
      <Screen width="max-w-4xl">
        <ScreenHeader title="Revision sheets" back={{ href: '/student/revision', label: 'All revision sheets' }} />
        <PremiumFeatureNotice title="Chapter revision sheets" description="Definitions, theorem statements and formula sheets for every chapter, with flashcards to practise them before a chapter test." />
      </Screen>
    );
  }

  const sheet = await loadRevisionSheet(chapterId, session.user.id, student?.class);
  if (!sheet) notFound();
  return <RevisionSheetClient sheet={sheet} />;
}
