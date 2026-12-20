'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bookmark, ChevronDown, ClipboardList, Eye, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import type { SourceBook } from '@/lib/question-source-filter';

/** Books, their chapters and exercises; any exercise becomes a test or homework in one step. */
export default function TeacherSmartbookClient({ books }: { books: SourceBook[] }) {
  const router = useRouter();
  const [making, setMaking] = useState<string | null>(null);

  const makeTest = async (exerciseId: string) => {
    setMaking(exerciseId);
    try {
      const res = await fetch(`/api/teacher/exercises/${exerciseId}/test`, { method: 'POST' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not make the test');
      toast.success(`Test made with ${body.questionCount} questions. Publish and assign it here.`);
      router.push(`/teacher/tests/${body.test.id}/assign`);
    } catch (error) {
      toast.error((error as Error).message);
      setMaking(null);
    }
  };


  return (
    <section aria-labelledby="exercises-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h2 id="exercises-heading" className="font-display text-2xl font-semibold text-foreground">Exercises as tests</h2>
          <p className="mt-1 text-muted-ink">Open any exercise of a book to go through its questions with their solutions, bookmark them or add them to a test, or set the whole exercise as a test or homework. Only approved questions are included, in the order the book prints them.</p>
        </div>
        <Link href="/teacher/smartbook/bookmarks" data-testid="my-bookmarks" className="app-secondary"><Bookmark className="h-4 w-4" aria-hidden /> My bookmarks</Link>
      </div>

      {books.length === 0 && (
        <p className="dashboard-empty">No book has approved questions yet.</p>
      )}

      <div className="space-y-6">
        {books.map((book) => (
          <section key={book.id} aria-labelledby={`b-${book.id}`} className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
            <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle px-5 py-4">
              <h3 id={`b-${book.id}`} className="font-display text-xl font-semibold text-foreground">{book.title}</h3>
              <span className="text-sm text-muted-ink">{book.className}, {book.total} approved questions</span>
            </header>
            <div className="divide-y divide-border-subtle">
              {book.chapters.map((chapter) => (
                <details key={chapter.id} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-5 py-3 transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-ink transition-transform duration-[var(--dur-short)] group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                    <span className="min-w-0 flex-1 font-bold text-foreground">{chapter.chapterNumber ? `${chapter.chapterNumber}. ` : ''}{chapter.name}</span>
                    <span className="text-sm tabular-nums text-muted-ink">{chapter.exercises.length} exercises, {chapter.total} questions</span>
                  </summary>
                  <ul className="divide-y divide-border-subtle px-5 pb-3">
                    {chapter.exercises.length === 0 && <li className="py-2 text-sm text-muted-ink">This chapter&apos;s questions are not divided into exercises yet.</li>}
                    {chapter.exercises.map((exercise) => (
                      <li key={exercise.id} data-testid={`teacher-exercise-${exercise.id}`} className="flex flex-wrap items-center gap-3 py-2.5">
                        <span className="min-w-0 flex-1 font-bold text-foreground">{exercise.label}</span>
                        <span className="text-sm tabular-nums text-muted-ink">{exercise.total} questions</span>
                        <Link href={`/teacher/smartbook/${book.id}/exercises/${exercise.id}`} data-testid={`open-exercise-${exercise.id}`} aria-label={`Open ${exercise.label}`} className={ROW_BTN}>
                          <Eye className="h-4 w-4" aria-hidden /> Open
                        </Link>
                        <button type="button" onClick={() => makeTest(exercise.id)} disabled={making !== null} data-testid={`make-test-${exercise.id}`} className={ROW_BTN}>
                          {making === exercise.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <ClipboardList className="h-4 w-4" aria-hidden />} Make a test
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

const ROW_BTN = 'inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 text-sm font-bold text-foreground transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
