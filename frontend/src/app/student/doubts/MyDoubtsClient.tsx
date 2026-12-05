'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Clock, HelpCircle, Loader2 } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import AskDoubtButton from '@/components/doubts/AskDoubtButton';
import { pastPaperLabel } from '@/lib/past-paper';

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

  useEffect(() => {
    fetch('/api/student/queries').then((r) => r.json()).then((d) => setDoubts(d.queries ?? [])).catch(() => setDoubts([]));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/student/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-indigo-700 dark:text-brand"><ArrowLeft className="h-4 w-4" />Student dashboard</Link>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HelpCircle className="h-9 w-9 text-indigo-600 dark:text-brand" />
            <div>
              <h1 className="font-display text-3xl font-black text-slate-900 dark:text-white">My Doubts</h1>
              <p className="text-slate-600 dark:text-slate-400">Your questions to your teacher, and the replies.</p>
            </div>
          </div>
          <AskDoubtButton />
        </div>
        {doubts === null ? (
          <Loader2 className="mx-auto my-20 h-8 w-8 animate-spin text-indigo-600 dark:text-brand" />
        ) : doubts.length === 0 ? (
          <div className="rounded-3xl border border-dashed bg-white p-12 text-center text-slate-600 dark:border-white/10 dark:bg-surface dark:text-slate-400">
            <p className="font-bold">No doubts yet.</p>
            <p className="mt-2 text-sm">Use &ldquo;Ask a doubt&rdquo; on any question, or the button above.</p>
          </div>
        ) : (
          <ol className="space-y-4">
            {doubts.map((d) => {
              const answered = d.replies.some((r) => r.sender.role !== 'STUDENT');
              return (
                <li key={d.id} className="rounded-2xl border bg-white p-5 dark:border-white/10 dark:bg-surface">
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
                    {answered
                      ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" />Answered</span>
                      : <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-amber-700 dark:bg-accent-warm/10 dark:text-accent-warm"><Clock className="h-3.5 w-3.5" />Waiting for your teacher</span>}
                    <span className="text-slate-500 dark:text-slate-400">{when(d.createdAt)}</span>
                  </div>
                  {d.question && (
                    <div className="mb-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-white/5 dark:text-slate-300">
                      <p className="mb-1 text-xs font-black uppercase tracking-widest text-slate-500">
                        {d.question.paperExam && d.question.paperYear ? pastPaperLabel({ exam: d.question.paperExam, year: d.question.paperYear }) : d.question.topic || 'Question'}
                      </p>
                      <div className="line-clamp-3"><MathRenderer content={d.question.content} /></div>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap font-medium text-slate-900 dark:text-white">{d.content}</p>
                  {d.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.imageUrl} alt="Your photo" className="mt-3 max-h-64 rounded-xl border dark:border-white/10" />
                  )}
                  {d.replies.length > 0 && (
                    <ol className="mt-4 space-y-3 border-l-2 border-indigo-200 pl-4 dark:border-brand/30">
                      {d.replies.map((r) => (
                        <li key={r.id}>
                          <p className="text-xs font-black text-slate-500 dark:text-slate-400">{r.sender.role === 'STUDENT' ? 'You' : r.sender.firstName || 'Your teacher'} · {when(r.createdAt)}</p>
                          <div className="mt-1 text-slate-800 dark:text-slate-100"><MathRenderer content={r.content} /></div>
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </main>
  );
}
