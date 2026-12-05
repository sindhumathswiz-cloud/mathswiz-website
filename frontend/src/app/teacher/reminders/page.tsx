import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import RemindersClient from './RemindersClient';

export default async function RemindersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !['TEACHER', 'ADMIN'].includes(session.user.role as string)) redirect('/login');
  return <RemindersClient />;
}
