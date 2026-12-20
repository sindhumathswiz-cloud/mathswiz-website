'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Layers, RotateCw } from 'lucide-react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import toast from 'react-hot-toast';
import { readJsonResponse } from '@/lib/http-json';
import type { SM2Grade } from '@/lib/spaced-repetition';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG } from '../../_components/screen';

type Card = { id: string; front: string; back: string; topic: string | null };

const GRADE_BUTTONS: { grade: SM2Grade; label: string; className: string }[] = [
  { grade: 'AGAIN', label: 'Again', className: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 active:bg-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30 dark:hover:bg-rose-500/20' },
  { grade: 'HARD', label: 'Hard', className: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 active:bg-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30 dark:hover:bg-amber-500/20' },
  { grade: 'GOOD', label: 'Good', className: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 active:bg-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30 dark:hover:bg-emerald-500/20' },
  { grade: 'EASY', label: 'Easy', className: 'bg-surface text-foreground border-border-subtle hover:bg-surface-muted active:bg-border-subtle' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function FlashcardStudyInner() {
  const searchParams = useSearchParams();
  const dueOnly = searchParams?.get('mode') === 'due';

  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [grading, setGrading] = useState(false);

  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson(`/api/student/flashcards/mine${dueOnly ? '?mode=due' : ''}`)
      .then((data) => { setCards(shuffle(data.cards || [])); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueOnly]);
  const retry = () => { setLoading(true); void load(); };

  const go = (delta: number) => {
    setFlipped(false);
    setIndex((i) => Math.max(0, Math.min(cards.length - 1, i + delta)));
  };

  const handleGrade = async (grade: SM2Grade) => {
    const card = cards[index];
    if (!card || grading) return;
    setGrading(true);
    try {
      const response = await fetch('/api/student/flashcards/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flashcardId: card.id, grade }),
      });
      if (!response.ok) {
        const body = await readJsonResponse(response);
        toast.error((body?.error as string) || 'Could not save that review');
        return;
      }
      // In due-only mode, a graded card may no longer belong in this
      // session (it's rescheduled forward), so drop it from the queue
      // rather than just advancing past it.
      if (dueOnly) {
        setCards((prev) => prev.filter((c) => c.id !== card.id));
        setFlipped(false);
        setIndex((i) => Math.min(i, Math.max(0, cards.length - 2)));
      } else {
        go(1);
      }
    } finally {
      setGrading(false);
    }
  };

  if (loading) return <Screen width="max-w-xl"><RowsSkeleton rows={3} label="Loading flashcards" /></Screen>;
  if (failed) return (
    <Screen width="max-w-xl">
      <ScreenHeader title={dueOnly ? 'Study due cards' : 'Study flashcards'} back={{ href: '/student/flashcards', label: 'All flashcards' }} />
      <ErrorState message="Could not load your flashcards." onRetry={retry} />
    </Screen>
  );

  return (
    <MotionConfig reducedMotion="user">
    <Screen width="max-w-xl">
      <ScreenHeader
        title={dueOnly ? 'Study due cards' : 'Study flashcards'}
        back={{ href: '/student/flashcards', label: 'All flashcards' }}
      />

        {cards.length === 0 ? (
          <EmptyState
            icon={Layers}
            title={dueOnly ? 'No cards due for review right now: nice work!' : 'No flashcards to study yet.'}
            action={<Link href="/student/flashcards" className="app-secondary">All flashcards</Link>}
          />
        ) : (
          <>
            <p className="mb-3 text-sm font-bold text-muted-ink" aria-live="polite">
              {dueOnly ? `${cards.length} due` : `Card ${index + 1} of ${cards.length}`}
            </p>
            <AnimatePresence mode="wait">
              <motion.button
                type="button"
                key={cards[index].id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                onClick={() => setFlipped((f) => !f)}
                className={`${PANEL} flex min-h-[16rem] w-full cursor-pointer flex-col items-center justify-center p-8 text-center transition-colors duration-[var(--dur-micro)] hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-muted sm:p-10`}
              >
                {cards[index].topic && <span className={`${TAG} mb-4`}>{cards[index].topic}</span>}
                <span className="block text-xl font-bold text-foreground">{flipped ? cards[index].back : cards[index].front}</span>
                {!flipped && <span className="mt-6 flex items-center gap-1 text-sm font-bold text-muted-ink"><RotateCw className="h-4 w-4" aria-hidden="true" />Tap to flip</span>}
              </motion.button>
            </AnimatePresence>

            {flipped ? (
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="How well did you recall it?">
                {GRADE_BUTTONS.map(({ grade, label, className }) => (
                  <button
                    key={grade}
                    type="button"
                    disabled={grading}
                    onClick={() => handleGrade(grade)}
                    className={`min-h-11 rounded-[var(--radius-control)] border px-3 text-sm font-bold transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50 ${className}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-6 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  disabled={index === 0}
                  className="app-secondary"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />Previous
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  disabled={index === cards.length - 1}
                  className="app-primary"
                >
                  Next<ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
    </Screen>
    </MotionConfig>
  );
}

export default function FlashcardStudyClient() {
  return (
    <Suspense fallback={<Screen width="max-w-xl"><RowsSkeleton rows={3} label="Loading flashcards" /></Screen>}>
      <FlashcardStudyInner />
    </Suspense>
  );
}
