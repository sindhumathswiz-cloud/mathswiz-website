'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookX, CalendarClock, ChevronRight, ClipboardList, Layers, Target } from 'lucide-react';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader } from '../_components/screen';

type ItemType = 'QUESTION_REVIEW' | 'FLASHCARD_REVIEW' | 'TEST' | 'INTERVENTION';
type PlannerItem = { id: string; type: ItemType; title: string; date: string; href: string };
type PlannerBucket = { label: string; date: string; items: PlannerItem[] };

const ITEM_META: Record<ItemType, { icon: typeof BookX; label: string; className: string }> = {
  QUESTION_REVIEW: { icon: BookX, label: 'Review', className: 'text-rose-600 dark:text-rose-400' },
  FLASHCARD_REVIEW: { icon: Layers, label: 'Flashcard', className: 'text-brand' },
  TEST: { icon: ClipboardList, label: 'Test / Homework', className: 'text-amber-600 dark:text-amber-300' },
  INTERVENTION: { icon: Target, label: 'Assigned by teacher', className: 'text-emerald-600 dark:text-emerald-400' },
};

export default function PlannerClient() {
  const [buckets, setBuckets] = useState<PlannerBucket[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/planner')
      .then((data) => { setBuckets(data.buckets || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };

  const totalDue = buckets.reduce((sum, b) => sum + b.items.length, 0);

  return (
    <Screen width="max-w-3xl">
      <ScreenHeader
        title="Revision Planner"
        description="Spaced reviews, tests, and assigned work, laid out for the week ahead."
      />

        {loading ? (
          <RowsSkeleton rows={4} label="Loading your planner" />
        ) : failed ? (
          <ErrorState message="Could not load your planner." onRetry={retry} />
        ) : totalDue === 0 ? (
          <EmptyState icon={CalendarClock} title="Nothing due this week: you're all caught up." />
        ) : (
          <div className="space-y-6">
            {buckets.map((bucket) => {
              const overdue = bucket.label === 'Overdue';
              return (
              <section key={bucket.label} aria-label={bucket.label}>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className={`font-display text-2xl font-semibold ${overdue ? 'text-rose-700 dark:text-rose-400' : 'text-foreground'}`}>
                    {bucket.label}
                  </h2>
                  <span className="text-sm font-bold text-muted-ink">{bucket.items.length} due</span>
                </div>
                {bucket.items.length === 0 ? (
                  <p className="text-sm text-muted-ink">Nothing due.</p>
                ) : (
                  <ul className={`${PANEL} divide-y divide-border-subtle overflow-hidden ${overdue ? 'border-rose-200 dark:border-rose-500/30' : ''}`}>
                    {bucket.items.map((item) => {
                      const meta = ITEM_META[item.type];
                      const Icon = meta.icon;
                      return (
                        <li key={item.id}>
                        <Link
                          href={item.href}
                          className="flex items-center gap-3 px-5 py-3 transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus active:bg-border-subtle"
                        >
                          <Icon className={`h-5 w-5 shrink-0 ${meta.className}`} aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-bold text-foreground">{item.title}</span>
                            <span className="text-sm text-muted-ink">{meta.label}</span>
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-ink" aria-hidden="true" />
                        </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              );
            })}
          </div>
        )}
    </Screen>
  );
}
