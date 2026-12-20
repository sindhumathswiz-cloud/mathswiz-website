'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HeartHandshake } from 'lucide-react';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG } from '../_components/screen';

/** "IN_PROGRESS" → "In progress": the stored enum, read as words. */
const words = (value?: string | null) => (value ? value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ') : '');

export default function StudentInterventionsClient() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/interventions')
      .then((data) => { setItems(data.interventions || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };

  const start = async (id: string) => {
    await fetch(`/api/student/interventions/${id}`, { method: 'PATCH' });
    await load();
  };

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="My support plans"
        description="Focused actions assigned by your teacher."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
      />

      {loading ? (
        <RowsSkeleton rows={2} label="Loading support plans" />
      ) : failed ? (
        <ErrorState message="Could not load your support plans." onRetry={retry} />
      ) : items.length === 0 ? (
        <EmptyState icon={HeartHandshake} title="No active support plans." />
      ) : (
        <ul className={`${PANEL} divide-y divide-border-subtle`}>
          {items.map((item) => (
            <li key={item.id} className="px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold text-foreground">{item.title}</h2>
                <span className={TAG}>{words(item.status)}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {item.type && <span className={TAG}>{words(item.type)}</span>}
                {item.topic && <span className={TAG}>{item.topic}</span>}
              </div>
              {item.description && <p className="mt-3 text-foreground">{item.description}</p>}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-ink">
                  {item.batch?.name || 'Individual support'}
                  {item.dueDate ? `, due ${new Date(item.dueDate).toLocaleDateString('en-IN')}` : ''}
                </p>
                {item.testAssignment?.test?.id ? (
                  <Link
                    href={`/student/tests/${item.testAssignment.test.id}/take`}
                    onClick={() => { if (item.status === 'ASSIGNED') start(item.id); }}
                    className="app-primary"
                  >
                    Start practice
                  </Link>
                ) : item.status === 'ASSIGNED' && (
                  <button type="button" onClick={() => start(item.id)} className="app-primary">
                    Start support plan
                  </button>
                )}
              </div>
              {item.outcomeNotes && (
                <p className="mt-4 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <strong>Outcome:</strong> {item.outcomeNotes}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
