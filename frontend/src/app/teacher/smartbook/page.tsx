import { requireTeacherPremium } from '@/lib/teacher-guard';
import { loadQuestionSources } from '@/lib/question-sources';
import { loadReaderShelf, teacherBooksWhere } from '@/lib/book-reader';
import BookShelf from '@/components/smartbook/BookShelf';
import TeacherSmartbookClient from './TeacherSmartbookClient';

export const dynamic = 'force-dynamic';

export default async function TeacherSmartbookPage() {
  const locked = await requireTeacherPremium('Books are locked', 'Premium teachers can read every published book with a whiteboard beside it, and set any exercise of a book as a test or homework in one step.');
  if (locked) return <div className="min-h-screen bg-background p-8">{locked}</div>;
  const [shelf, books] = await Promise.all([loadReaderShelf(teacherBooksWhere), loadQuestionSources()]);
  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <section aria-labelledby="books-heading">
        <h1 id="books-heading" className="font-display text-3xl font-semibold text-foreground">Books</h1>
        <p className="mb-6 mt-1 text-muted-ink">Every published book, page by page as printed, with a whiteboard beside it.</p>
        <BookShelf books={shelf} hrefBase="/teacher/smartbook" coverBase="/api/teacher/smartbook" empty="No book is published yet. Publish one from the admin book catalogue." />
      </section>
      <TeacherSmartbookClient books={books} />
    </div>
  );
}
