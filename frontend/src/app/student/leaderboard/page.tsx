import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import Leaderboard from '@/components/Leaderboard';
import { Screen, ScreenHeader } from '../_components/screen';

export default async function StudentLeaderboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'STUDENT') redirect('/login');

  return (
    <Screen width="max-w-2xl">
      <ScreenHeader title="Batch Leaderboard" description="Rewards accuracy, improvement, consistency, and effort, not just raw marks." />
      <Leaderboard />
    </Screen>
  );
}
