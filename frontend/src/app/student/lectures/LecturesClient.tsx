'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ExternalLink, PlaySquare } from 'lucide-react';
import { isMicrosoftRecording } from '@/lib/lecture-library';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG } from '../_components/screen';

type Lecture = { id: string; title: string; startTime: string; recordingUrl: string; chapter: string | null; batchName?: string | null };
type Group = { chapter: string; lectures: Lecture[] };

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export default function LecturesClient() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/lectures')
      .then((d) => { setGroups(d.groups ?? []); setTotal(d.total ?? 0); setFailed(false); })
      .catch(() => setFailed(true));

  useEffect(() => { void load(); }, []);
  const retry = () => { setFailed(false); setGroups(null); void load(); };

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="Recorded Lectures"
        description="Every recorded class of your batch, chapter by chapter. Missed a class? Catch up here."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
      />

        {failed ? (
          <ErrorState message="Could not load the recordings." onRetry={retry} />
        ) : groups === null ? (
          <RowsSkeleton rows={3} label="Loading recorded lectures" />
        ) : total === 0 ? (
          <EmptyState icon={PlaySquare} title="No recordings yet." detail="Recordings of your batch's classes appear here after each class." />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-ink">Recordings open in Microsoft Teams. If it asks you to sign in, use the Microsoft account you join classes with.</p>
            <ol className={`${PANEL} divide-y divide-border-subtle overflow-hidden`}>
              {groups.map((g) => {
                const expanded = open === g.chapter || groups.length === 1;
                return (
                  <li key={g.chapter}>
                    <button type="button" onClick={() => setOpen(expanded ? null : g.chapter)} aria-expanded={expanded}
                      className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus active:bg-border-subtle sm:px-6">
                      <span className="text-lg font-bold text-foreground">{g.chapter}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className={TAG}>{g.lectures.length} {g.lectures.length === 1 ? 'class' : 'classes'}</span>
                        <ChevronDown className={`h-4 w-4 text-muted-ink transition-transform duration-[var(--dur-short)] ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </span>
                    </button>
                    {expanded && (
                      <ol className="divide-y divide-border-subtle border-t border-border-subtle bg-surface-muted/40">
                        {g.lectures.map((l, i) => (
                          <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
                            <div className="min-w-0">
                              <p className="font-bold text-foreground"><span className="mr-2 text-muted-ink">{i + 1}.</span>{l.title}</p>
                              <p className="text-sm text-muted-ink">{day(l.startTime)}{l.batchName ? `, ${l.batchName}` : ''}</p>
                            </div>
                            <a href={l.recordingUrl} target="_blank" rel="noopener noreferrer" className="app-secondary">
                              Watch{isMicrosoftRecording(l.recordingUrl) ? ' in Teams' : ''}<ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ol>
                    )}
                  </li>
                );
              })}
            </ol>
          </>
        )}
    </Screen>
  );
}
