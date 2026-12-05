import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import TeacherLecturesClient from './TeacherLecturesClient';

export default async function TeacherLecturesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !['TEACHER', 'ADMIN'].includes(session.user.role as string)) redirect('/login');
  return <TeacherLecturesClient />;
}
