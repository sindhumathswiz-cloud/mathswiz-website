import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { PremiumFeatureNotice } from '@/components/PremiumAccess';
import { studentSmartbookAccess } from '@/lib/smartbook-data';
import { loadReaderShelf, studentBooksWhere } from '@/lib/book-reader';
import BookShelf from '@/components/smartbook/BookShelf';
import { Screen, ScreenHeader } from '../_components/screen';

export const dynamic = 'force-dynamic';

const BOOKS_PREMIUM_DESCRIPTION = 'Read your textbooks page by page, exactly as printed, with a whiteboard beside them to work on.';

export default async function StudentBooksPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'STUDENT') redirect('/login');
  const access = await studentSmartbookAccess(session.user.id);
  // Free students get the notice only: nothing about the books is fetched for them.
  const books = access.premium ? await loadReaderShelf(studentBooksWhere(access.className)) : [];

  return (
    <Screen>
      <ScreenHeader
        title="My Books"
        description="Your textbooks, page by page as printed, with a whiteboard beside them to write and work on."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
      />

        {!access.premium ? (
          <PremiumFeatureNotice title="My Books" description={BOOKS_PREMIUM_DESCRIPTION} />
        ) : (
          <BookShelf books={books} hrefBase="/student/smartbook" coverBase="/api/student/smartbook" empty={`No books are ready for ${access.className ?? 'your class'} yet. They appear here as your teachers publish them.`} />
        )}
    </Screen>
  );
}
