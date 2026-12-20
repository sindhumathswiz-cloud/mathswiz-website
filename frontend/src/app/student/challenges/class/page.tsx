import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import ClassChallenge from '@/components/ClassChallenge';
import { Screen, ScreenHeader } from '../../_components/screen';

export default async function ClassChallengePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'STUDENT') redirect('/login');

  return (
    <Screen width="max-w-2xl">
      <ScreenHeader title="Class Challenge" description="A time-boxed, teacher-run challenge for your batch." />
      <ClassChallenge />
    </Screen>
  );
}
