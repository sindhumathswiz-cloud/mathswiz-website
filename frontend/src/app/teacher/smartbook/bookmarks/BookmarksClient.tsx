'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import TeacherQuestionTools from '@/components/smartbook/TeacherQuestionTools';
import { parseQuestionOptions } from '@/lib/arena-answer';

interface BookmarkedQuestion {
  id: string;
  content: string;
  options: unknown;
  correctAnswer: string | null;
  explanation: string | null;
  printedNumber: string | null;
  sourcePageStart: number | null;
  topic: string | null;
  book: { id: string; title: string } | null;
  bookChapter: { name: string } | null;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** A teacher's bookmarked questions, to add to tests or let go of. */
export default function BookmarksClient() {
  const [questions, setQuestions] = useState<BookmarkedQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/teacher/favorites')
      .then(async (res) => { const body = await res.json(); if (!res.ok) throw new Error(body.error || 'Could not load your bookmarks'); return body.questions as BookmarkedQuestion[]; })
      .then(setQuestions)
      .catch((e) => setError((e as Error).message));
  }, []);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <Link href="/teacher/smartbook" className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><ArrowLeft className="h-4 w-4" aria-hidden />Smartbook</Link>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold text-foreground">My bookmarks</h1>
        <p className="mt-1 text-muted-ink">Questions you have saved from the books, newest first. Add any of them to a test you are putting together.</p>
      </header>

      {error && <p role="alert" className="rounded-2xl border border-rose-300/60 bg-rose-50 p-4 text-sm font-bold text-rose-800 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
      {!questions && !error && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading bookmarks">
          {[0, 1].map((i) => <div key={i} className="h-48 rounded-3xl border border-border-subtle bg-surface motion-safe:animate-pulse" />)}
        </div>
      )}
      {questions?.length === 0 && (
        <p className="dashboard-empty">
          No bookmarks yet. Open an exercise in Smartbook and use Bookmark on any question.
        </p>
      )}

      <ul className="space-y-4">
        {questions?.map((q) => {
          const options = parseQuestionOptions(q.options);
          return (
            <li key={q.id} data-testid={`bookmarked-${q.id}`} className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)]">
              <p className="mb-2 text-sm text-muted-ink">
                {[q.book?.title, q.bookChapter?.name ?? q.topic, q.printedNumber ? `Q${q.printedNumber}` : null, q.sourcePageStart != null ? `p. ${q.sourcePageStart}` : null].filter(Boolean).join(', ')}
              </p>
              <div className="text-sm text-foreground"><MathRenderer content={q.content} /><QuestionFigures questionId={q.id} /></div>
              {options.length > 0 && (
                <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
                  {options.map((opt, i) => (
                    <li key={i} className={`flex gap-2 rounded-lg px-2 py-1 ${q.correctAnswer?.trim() === LETTERS[i] ? 'bg-emerald-50 font-bold text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200' : 'text-foreground'}`}>
                      <span className="font-bold">{LETTERS[i]}</span><span className="min-w-0"><MathRenderer content={opt} /></span>
                    </li>
                  ))}
                </ol>
              )}
              {(q.explanation || (q.correctAnswer && options.length === 0)) && (
                <details className="mt-3 text-sm">
                  <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-md font-bold text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Answer and solution</summary>
                  <div className="mt-2 space-y-2 rounded-2xl bg-surface-muted p-3 text-foreground">
                    {q.correctAnswer && options.length === 0 && <div className="flex flex-wrap items-baseline gap-1.5 font-bold"><span>Answer:</span> <MathRenderer content={q.correctAnswer} /></div>}
                    {q.explanation && <div><MathRenderer content={q.explanation} /></div>}
                  </div>
                </details>
              )}
              <div className="mt-4 border-t border-border-subtle pt-3">
                <TeacherQuestionTools
                  questionId={q.id}
                  bookmarked
                  onBookmarkChange={(on) => { if (!on) setQuestions((all) => all?.filter((x) => x.id !== q.id) ?? null); }}
                  newTestTitle={q.bookChapter?.name ? `${q.bookChapter.name} · selected questions` : 'Selected questions'}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
