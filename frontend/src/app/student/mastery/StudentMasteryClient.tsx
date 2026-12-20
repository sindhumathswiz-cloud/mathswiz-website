'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Target } from 'lucide-react';
import { masteryBand, masterySummary, type MasteryTopic } from '@/lib/mastery-view';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader } from '../_components/screen';

type History = { id: string; topic: string; source: string; previousScore: number; newScore: number; delta: number; createdAt: string };

const BAND_BAR = { needs_support: 'bg-rose-500', developing: 'bg-amber-500', secure: 'bg-emerald-500' };

export default function StudentMasteryClient() {
  const [topics, setTopics] = useState<MasteryTopic[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [loading, setLoading] = useState(true);
  const [mistakesDue, setMistakesDue] = useState(0);
  const [failed, setFailed] = useState(false);
  const load = () =>
    getJson('/api/student/mastery')
      .then((data) => { setTopics(data.topics || []); setHistory(data.history || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };
  useEffect(() => { fetch('/api/student/practice/mistakes').then((response) => response.json()).then((data) => { if (typeof data.dueCount === 'number') setMistakesDue(data.dueCount); }).catch(() => {}); }, []);
  const summary = useMemo(() => masterySummary(topics), [topics]);

  const stats: [string, string | number][] = [
    ['Average', `${summary.average}%`],
    ['Needs support', summary.needsSupport.length],
    ['Developing', summary.developing.length],
    ['Secure', summary.secure.length],
  ];

  return (
    <Screen width="max-w-6xl">
      <ScreenHeader
        title="My mastery"
        description="See secure topics and where to practise next."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
        actions={mistakesDue > 0 && (
          <Link href="/student/practice?mode=mistakes" className="app-primary">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />Review {mistakesDue} mistake{mistakesDue === 1 ? '' : 's'}
          </Link>
        )}
      />
      {loading ? (
        <RowsSkeleton rows={4} label="Loading your mastery" />
      ) : failed ? (
        <ErrorState message="Could not load your mastery." onRetry={retry} />
      ) : topics.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Complete practice or a test to begin building mastery."
          action={<Link href="/student/practice" className="app-secondary">Practice Arena</Link>}
        />
      ) : (
        <div className="space-y-6">
          <dl className={`${PANEL} grid grid-cols-2 divide-border-subtle sm:grid-cols-4 sm:divide-x`}>
            {stats.map(([label, value]) => (
              <div key={label} className="px-5 py-4">
                <dt className="text-sm font-bold text-muted-ink">{label}</dt>
                <dd className="font-display text-3xl font-semibold text-foreground tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <section className={`${PANEL} p-5 sm:p-6`} aria-labelledby="topic-mastery">
            <h2 id="topic-mastery" className="mb-5 font-display text-2xl font-semibold text-foreground">Topic mastery</h2>
            <ul className="space-y-5">
              {topics.map((item) => {
                const band = masteryBand(item.masteryScore);
                return (
                  <li key={item.topic}>
                    <div className="mb-1 flex justify-between gap-3 font-bold text-foreground"><span>{item.topic}</span><span className="tabular-nums">{item.masteryScore}%</span></div>
                    <div className="h-3 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true"><div className={`h-full ${BAND_BAR[band]}`} style={{ width: `${item.masteryScore}%` }} /></div>
                    {typeof item.avgTimeSeconds === 'number' && (
                      <p className="mt-1 text-sm text-muted-ink">Avg {item.avgTimeSeconds}s / question{item.attemptsCount ? `, ${item.attemptsCount} attempts` : ''}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={`${PANEL} overflow-hidden`} aria-labelledby="recent-changes">
            <h2 id="recent-changes" className="border-b border-border-subtle px-5 py-4 font-display text-2xl font-semibold text-foreground sm:px-6">Recent changes</h2>
            {history.length === 0 ? (
              <p className="px-5 py-5 text-muted-ink sm:px-6">No changes yet.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {history.slice(0, 20).map((item) => (
                  <li key={item.id} className="flex justify-between gap-4 px-5 py-3 sm:px-6">
                    <div>
                      <p className="font-bold text-foreground">{item.topic}</p>
                      <p className="text-sm text-muted-ink">{item.source}, {new Date(item.createdAt).toLocaleDateString('en-IN')}</p>
                    </div>
                    <span className={`font-extrabold tabular-nums ${item.delta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                      {item.previousScore} to {item.newScore}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Screen>
  );
}
