'use client';

import React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle, MinusCircle, ChevronRight } from 'lucide-react';
import { Suspense, useState, useEffect } from 'react';

// The result reads its figures from the URL, which a statically built page only has in the browser.
export default function ExamResultPage() {
  return <Suspense fallback={null}><ExamResult /></Suspense>;
}

function ExamResult() {
  const searchParams = useSearchParams();
  const attemptId = searchParams.get('attemptId') ?? '';
  const score = parseFloat(searchParams.get('score') ?? '0');
  const correct = parseInt(searchParams.get('correct') ?? '0');
  const incorrect = parseInt(searchParams.get('incorrect') ?? '0');
  const skipped = parseInt(searchParams.get('skipped') ?? '0');
  const total = correct + incorrect + skipped;
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  const getMessage = () => {
    if (percentage >= 80) return { text: 'Excellent Performance!', color: 'text-emerald-700 dark:text-emerald-400' };
    if (percentage >= 60) return { text: 'Good Effort! Keep Going', color: 'text-brand' };
    if (percentage >= 40) return { text: 'Needs Improvement', color: 'text-amber-800 dark:text-amber-300' };
    return { text: 'Keep Practicing! You Can Do It', color: 'text-rose-700 dark:text-rose-400' };
  };
  const { text: msgText, color: msgColor } = getMessage();

  // Real batch figures only: until the analytics answer (or when nobody else has a score yet) the panel stays hidden.
  const [analytics, setAnalytics] = useState<{ avg: number; topper: number } | null>(null);
  const testId = searchParams.get('testId');

  useEffect(() => {
    if (testId) {
      fetch(`/api/student/tests/analytics?testId=${testId}`)
        .then(res => res.json())
        .then(data => {
            if (data.success && data.topper > 0) {
                setAnalytics({ avg: data.avg, topper: data.topper });
            }
        })
        .catch(() => {});
    }
  }, [testId]);
  const scale = Math.max(analytics?.topper ?? 0, score, 1);

  const bar = (value: number) => `${Math.max(0, Math.min(100, Math.round((value / scale) * 100)))}%`;

  return (
    <div className="flex min-h-full items-start justify-center bg-background px-4 py-8 sm:py-12">
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">

        <div className="border-b border-border-subtle px-6 py-7 text-center sm:px-8">
          <h1 className="font-display text-3xl font-semibold text-foreground">Exam Submitted!</h1>
          <p className="mt-1 text-sm text-muted-ink">Your responses have been recorded successfully.</p>
          <p className="mt-6 text-sm font-bold text-muted-ink">Total Score</p>
          <p className="text-6xl font-black text-foreground tabular-nums">
            {score > 0 ? '+' : ''}{score}
          </p>
          <p className={`mt-2 text-lg font-black ${msgColor}`}>{msgText}</p>
        </div>

        <dl className="grid grid-cols-3 divide-x divide-border-subtle border-b border-border-subtle text-center">
          <div className="px-4 py-5">
            <dt className="flex items-center justify-center gap-1.5 text-sm font-bold text-muted-ink"><CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden />Correct</dt>
            <dd className="mt-1 text-3xl font-black text-foreground tabular-nums">{correct}</dd>
          </div>
          <div className="px-4 py-5">
            <dt className="flex items-center justify-center gap-1.5 text-sm font-bold text-muted-ink"><XCircle className="h-4 w-4 text-rose-700 dark:text-rose-400" aria-hidden />Wrong</dt>
            <dd className="mt-1 text-3xl font-black text-foreground tabular-nums">{incorrect}</dd>
          </div>
          <div className="px-4 py-5">
            <dt className="flex items-center justify-center gap-1.5 text-sm font-bold text-muted-ink"><MinusCircle className="h-4 w-4" aria-hidden />Skipped</dt>
            <dd className="mt-1 text-3xl font-black text-foreground tabular-nums">{skipped}</dd>
          </div>
        </dl>

        <div className="border-b border-border-subtle px-6 py-5 sm:px-8">
          <div className="mb-2 flex justify-between text-sm font-bold text-muted-ink">
            <span>Accuracy</span>
            <span className="text-foreground tabular-nums">{percentage}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-surface-muted" role="presentation">
            <div className="h-full rounded-full bg-foreground" style={{ width: `${percentage}%` }} />
          </div>
        </div>

        {analytics && <div className="border-b border-border-subtle px-6 py-6 sm:px-8">
          <h2 className="mb-4 font-display text-xl font-semibold text-foreground">Topper Analytics</h2>
          <dl className="space-y-4 text-sm font-bold">
            {[
              { label: 'Your Score', value: score, fill: 'bg-foreground' },
              { label: 'Batch Average', value: analytics.avg, fill: 'bg-emerald-600 dark:bg-emerald-400' },
              { label: 'Batch Topper', value: analytics.topper, fill: 'bg-primary' },
            ].map(({ label, value, fill }) => (
              <div key={label}>
                <div className="mb-1 flex justify-between">
                  <dt className="text-muted-ink">{label}</dt>
                  <dd className="text-foreground tabular-nums">{value}</dd>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-muted" role="presentation">
                  <div className={`h-full rounded-full ${fill}`} style={{ width: bar(value) }} />
                </div>
              </div>
            ))}
          </dl>
        </div>}

        <div className="flex flex-col gap-3 px-6 py-6 sm:px-8">
          {attemptId && (
            <Link href={`/student/performance/${attemptId}`} className="app-primary w-full">
              See the full analysis <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
          <Link href="/student/dashboard" className={`${attemptId ? 'app-secondary' : 'app-primary'} w-full`}>
            Back to Dashboard <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link href="/student/mock-tests" className="app-secondary w-full border-transparent">
            Try Another Test
          </Link>
        </div>
      </div>
    </div>
  );
}
