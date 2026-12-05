'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Loader2, PlaySquare } from 'lucide-react';
import { isMicrosoftRecording } from '@/lib/lecture-library';

type Lecture = { id: string; title: string; startTime: string; recordingUrl: string; chapter: string | null; batchName?: string | null };
type Group = { chapter: string; lectures: Lecture[] };

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export default function LecturesClient() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/student/lectures').then((r) => r.json()).then((d) => { setGroups(d.groups ?? []); setTotal(d.total ?? 0); }).catch(() => setGroups([]));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/student/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-indigo-700 dark:text-brand"><ArrowLeft className="h-4 w-4" />Student dashboard</Link>
        <div className="mb-8 flex items-start gap-3">
          <PlaySquare className="mt-1 h-9 w-9 shrink-0 text-indigo-600 dark:text-brand" />
          <div>
            <h1 className="font-display text-3xl font-black text-slate-900 dark:text-white">Recorded Lectures</h1>
            <p className="text-slate-600 dark:text-slate-400">Every recorded class of your batch, chapter by chapter. Missed a class? Catch up here.</p>
          </div>
        </div>

        {groups === null ? (
          <Loader2 className="mx-auto my-20 h-8 w-8 animate-spin text-indigo-600 dark:text-brand" />
        ) : total === 0 ? (
          <div className="rounded-3xl border border-dashed bg-white p-12 text-center text-slate-600 dark:border-white/10 dark:bg-surface dark:text-slate-400">
            <p className="font-bold">No recordings yet.</p>
            <p className="mt-2 text-sm">Recordings of your batch&apos;s classes appear here after each class.</p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">Recordings open in Microsoft Teams. If it asks you to sign in, use the Microsoft account you join classes with.</p>
            <ol className="space-y-3">
              {groups.map((g) => {
                const expanded = open === g.chapter || groups.length === 1;
                return (
                  <li key={g.chapter} className="overflow-hidden rounded-2xl border bg-white dark:border-white/10 dark:bg-surface">
                    <button type="button" onClick={() => setOpen(expanded ? null : g.chapter)} aria-expanded={expanded}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-white/5">
                      <span className="font-display text-lg font-black text-slate-900 dark:text-white">{g.chapter}</span>
                      <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-700 dark:bg-brand/15 dark:text-brand">{g.lectures.length} {g.lectures.length === 1 ? 'class' : 'classes'}</span>
                    </button>
                    {expanded && (
                      <ol className="divide-y border-t dark:divide-white/5 dark:border-white/10">
                        {g.lectures.map((l, i) => (
                          <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white"><span className="mr-2 text-slate-400">{i + 1}.</span>{l.title}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{day(l.startTime)}{l.batchName ? ` · ${l.batchName}` : ''}</p>
                            </div>
                            <a href={l.recordingUrl} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-black text-white hover:bg-indigo-700 dark:bg-brand">
                              Watch{isMicrosoftRecording(l.recordingUrl) ? ' in Teams' : ''}<ExternalLink className="h-4 w-4" />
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
      </div>
    </main>
  );
}
