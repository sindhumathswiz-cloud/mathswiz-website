'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, HelpCircle } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import AskDoubtButton from '@/components/doubts/AskDoubtButton';
import { pastPaperLabel } from '@/lib/past-paper';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader } from '../_components/screen';

type Reply = { id: string; content: string; imageUrl: string | null; createdAt: string; sender: { firstName: string | null; role: string } };
type Doubt = {
  id: string; content: string; imageUrl: string | null; status: string; createdAt: string;
  teacher: { firstName: string | null; lastName: string | null };
  question: { id: string; content: string; paperExam: string | null; paperYear: number | null; topic: string | null } | null;
  replies: Reply[];
};

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function MyDoubtsClient() {
  const [doubts, setDoubts] = useState<Doubt[] | null>(null);

  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/queries')
      .then((d) => { setDoubts(d.queries ?? []); setFailed(false); })
      .catch(() => setFailed(true));

  useEffect(() => { void load(); }, []);
  const retry = () => { setFailed(false); setDoubts(null); void load(); };

  return (
    <Screen width="max-w-3xl">
      <ScreenHeader
        title="My Doubts"
        description="Your questions to your teacher, and the replies."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
        actions={<AskDoubtButton />}
      />
        {failed ? (
          <ErrorState message="Could not load your doubts." onRetry={retry} />
        ) : doubts === null ? (
          <RowsSkeleton rows={3} label="Loading your doubts" />
        ) : doubts.length === 0 ? (
          <EmptyState icon={HelpCircle} title="No doubts yet." detail={<>Use &ldquo;Ask a doubt&rdquo; on any question, or the button above.</>} />
        ) : (
          <ol className={`${PANEL} divide-y divide-border-subtle`}>
            {doubts.map((d) => {
              const answered = d.replies.some((r) => r.sender.role !== 'STUDENT');
              return (
                <li key={d.id} className="px-5 py-5 sm:px-6">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {answered
                      ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />Answered</span>
                      : <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><Clock className="h-3.5 w-3.5" aria-hidden="true" />Waiting for your teacher</span>}
                    <span className="text-sm text-muted-ink">{when(d.createdAt)}</span>
                  </div>
                  {d.question && (
                    <div className="mb-3 rounded-2xl bg-surface-muted p-3 text-sm text-foreground">
                      <p className="mb-1 text-sm font-bold text-muted-ink">
                        {d.question.paperExam && d.question.paperYear ? pastPaperLabel({ exam: d.question.paperExam, year: d.question.paperYear }) : d.question.topic || 'Question'}
                      </p>
                      <div className="line-clamp-3"><MathRenderer content={d.question.content} /></div>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap text-foreground">{d.content}</p>
                  {d.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.imageUrl} alt="Your photo" className="mt-3 max-h-64 rounded-2xl border border-border-subtle" />
                  )}
                  {d.replies.length > 0 && (
                    <ol className="mt-4 space-y-3 border-l-2 border-border-subtle pl-4">
                      {d.replies.map((r) => (
                        <li key={r.id}>
                          <p className="text-sm font-bold text-muted-ink">{r.sender.role === 'STUDENT' ? 'You' : r.sender.firstName || 'Your teacher'}<span className="font-normal">, {when(r.createdAt)}</span></p>
                          <div className="mt-1 text-foreground"><MathRenderer content={r.content} /></div>
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        )}
    </Screen>
  );
}
