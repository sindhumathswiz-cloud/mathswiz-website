import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import PercentileTablesClient from './PercentileTablesClient';

export default async function PercentileTablesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'ADMIN') redirect('/login');
  return <PercentileTablesClient />;
}
