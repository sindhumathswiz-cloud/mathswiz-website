import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import AttendanceClient from './AttendanceClient';

export default async function AttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !['TEACHER', 'ADMIN'].includes(session.user.role as string)) redirect('/login');
  return <AttendanceClient />;
}
