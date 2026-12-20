'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { decodeImageRefs } from '@/lib/answer-images';

type Submission = {
  id: string;
  subjectiveText: string | null;
  subjectiveImage: string | null;
  marksAwarded: number;
  // What the question is worth in its paper; null when it could not be worked out.
  maxMarks: number | null;
  reviewStatus: 'PENDING' | 'REVIEWED';
  teacherFeedback: string | null;
  question: { content: string; explanation: string | null };
  attempt: { user: { firstName: string; lastName: string | null }; test: { title: string; totalMarks: number } };
};

export default function HomeworkReviewClient() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const response = await fetch('/api/teacher/homework/submissions');
    const data = await response.json();
    setSubmissions(response.ok ? data.submissions : []);
    if (!response.ok) toast.error(data.error || 'Unable to load written answers');
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const review = async (event: React.FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSavingId(id);
    const response = await fetch(`/api/teacher/homework/submissions/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ marksAwarded: Number(form.get('marksAwarded')), teacherFeedback: form.get('teacherFeedback') }),
    });
    const data = await response.json();
    if (response.ok) { toast.success('Marked'); await load(); }
    else toast.error(data.error || 'Unable to save review');
    setSavingId(null);
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <Link href="/teacher/dashboard" className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><ArrowLeft className="h-4 w-4" aria-hidden />Teacher dashboard</Link>
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold text-foreground">Written answers</h1>
        <p className="mt-1 max-w-2xl text-muted-ink">Written answers from homework and mock exams. Award marks and leave feedback; the student&apos;s total updates when you save.</p>
      </header>
      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading written answers">
          {[0, 1].map((i) => <div key={i} className="h-72 rounded-3xl border border-border-subtle bg-surface motion-safe:animate-pulse" />)}
        </div>
      ) : submissions.length === 0 ? (
        <div className="dashboard-empty font-bold">No written answers awaiting review.</div>
      ) : (
        <div className="space-y-6">{submissions.map((item) => (
          <article key={item.id} className="rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold text-foreground">{item.attempt.user.firstName} {item.attempt.user.lastName}</h2>
                <p className="text-sm text-muted-ink">{item.attempt.test.title}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${item.reviewStatus === 'PENDING' ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>{item.reviewStatus === 'PENDING' ? 'Pending' : 'Reviewed'}</span>
            </div>
            <p className="mb-3 font-semibold text-foreground">{item.question.content}</p>
            <div className="mb-5 rounded-2xl bg-surface-muted p-4 text-foreground">
              {item.subjectiveText ? <p className="whitespace-pre-wrap">{item.subjectiveText}</p> : decodeImageRefs(item.subjectiveImage).length === 0 && <p className="text-muted-ink">No answer given.</p>}
              {decodeImageRefs(item.subjectiveImage).length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-3" aria-label="Photos of the student's working">
                  {decodeImageRefs(item.subjectiveImage).map((url, i) => (
                    <li key={url}>
                      <a href={url} target="_blank" rel="noreferrer" title="Open full size" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`Photo ${i + 1} of the student's working`} data-testid="submission-photo" className="h-32 w-32 rounded-xl border border-border-subtle object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <form onSubmit={(event) => review(event, item.id)} className="grid gap-4 md:grid-cols-[140px_1fr_auto] md:items-end">
              <label className="text-sm font-bold text-muted-ink">Marks{item.maxMarks !== null ? ` (out of ${item.maxMarks})` : ''}<input name="marksAwarded" type="number" min="0" max={item.maxMarks ?? 1000} step="0.5" required defaultValue={item.marksAwarded} className="app-field mt-1 w-full" /></label>
              <label className="text-sm font-bold text-muted-ink">Feedback<textarea name="teacherFeedback" required maxLength={5000} defaultValue={item.teacherFeedback || ''} rows={2} className="app-field mt-1 w-full font-medium" /></label>
              <button type="submit" disabled={savingId === item.id} className="app-secondary">{savingId === item.id ? 'Saving…' : 'Save review'}</button>
            </form>
          </article>
        ))}</div>
      )}
    </div>
  );
}
