'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookX, Pin, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import { readJsonResponse } from '@/lib/http-json';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG, TEXT_LINK } from '../_components/screen';

type Entry = {
  questionId: string;
  question: { id: string; content: string; topic: string | null; subject: string | null; difficulty: string };
  source: 'auto' | 'flagged' | 'both';
  missCount: number | null;
  dueAt: string | null;
  flaggedEntryId: string | null;
  flaggedAt: string | null;
  note: string | null;
};

function dueLabel(dueAt: string | null): string {
  if (!dueAt) return '';
  const diffMs = new Date(dueAt).getTime() - Date.now();
  const hours = Math.round(Math.abs(diffMs) / (60 * 60 * 1000));
  if (diffMs <= 0) return hours < 1 ? 'due now' : `due ${hours}h ago`;
  return hours < 24 ? `due in ${hours}h` : `due in ${Math.round(hours / 24)}d`;
}

export default function MistakesNotebookClient() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const [failed, setFailed] = useState(false);

  const load = () => {
    setLoading(true);
    getJson('/api/student/mistakes/notebook')
      .then((data) => { setEntries(data.entries || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const remove = async (entryId: string) => {
    setRemovingId(entryId);
    try {
      const response = await fetch(`/api/student/mistakes/notebook/${entryId}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = await readJsonResponse(response);
        toast.error(body?.error as string || 'Could not remove entry');
        return;
      }
      // For a "both" entry, only the flag half goes away -- the question is
      // still an auto-captured mistake until it's answered correctly again,
      // so it must stay in the list (now as source: 'auto').
      setEntries((prev) => prev.flatMap((e) => {
        if (e.flaggedEntryId !== entryId) return [e];
        if (e.source === 'flagged') return [];
        return [{ ...e, source: 'auto' as const, flaggedEntryId: null, flaggedAt: null, note: null }];
      }));
    } finally {
      setRemovingId(null);
    }
  };

  const dueCount = entries.filter((e) => e.dueAt && new Date(e.dueAt).getTime() <= Date.now()).length;

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="My Mistakes"
        description="Questions you got wrong, and questions you pinned for review."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
        actions={dueCount > 0 && (
          <Link href="/student/practice?mode=mistakes" className="app-primary">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />Review {dueCount} due now
          </Link>
        )}
      />

        {loading ? (
          <RowsSkeleton rows={4} label="Loading your mistakes" />
        ) : failed ? (
          <ErrorState message="Could not load your mistakes." onRetry={load} />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={BookX}
            title="Nothing here yet"
            detail="Wrong answers land here automatically, and you can pin any question from Practice Arena."
            action={<Link href="/student/practice" className="app-secondary">Practice Arena</Link>}
          />
        ) : (
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {entries.map((entry) => {
              const due = Boolean(entry.dueAt && new Date(entry.dueAt).getTime() <= Date.now());
              return (
              <li key={entry.questionId} data-testid={`mistake-${entry.questionId}`} className="px-5 py-5 sm:px-6">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {(entry.source === 'auto' || entry.source === 'both') && (
                    <>
                      {entry.dueAt && <span className={due ? 'inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : TAG}>{dueLabel(entry.dueAt)}</span>}
                      <span className={TAG}>missed {entry.missCount}×</span>
                    </>
                  )}
                  {(entry.source === 'flagged' || entry.source === 'both') && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-xs font-bold text-background"><Pin className="h-3 w-3" aria-hidden="true" />pinned</span>
                  )}
                  {entry.question.topic && <span className={TAG}>{entry.question.topic}</span>}
                </div>
                <div className="text-foreground"><MathRenderer content={entry.question.content} /><QuestionFigures questionId={entry.questionId} /></div>
                {entry.note && <p className="mt-2 text-sm text-muted-ink">Your note: {entry.note}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                  <Link href={`/student/practice?mode=mistakes${entry.question.topic ? `&topic=${encodeURIComponent(entry.question.topic)}` : ''}`} className={`inline-flex min-h-10 items-center text-sm ${TEXT_LINK}`}>
                    Practice this
                  </Link>
                  {entry.flaggedEntryId && (
                    <button
                      type="button"
                      onClick={() => remove(entry.flaggedEntryId!)}
                      disabled={removingId === entry.flaggedEntryId}
                      className="inline-flex min-h-10 items-center gap-1 rounded-full text-sm font-bold text-rose-600 underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:text-rose-800 disabled:opacity-50 dark:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />Remove from notebook
                    </button>
                  )}
                </div>
              </li>
              );
            })}
          </ul>
        )}
    </Screen>
  );
}
