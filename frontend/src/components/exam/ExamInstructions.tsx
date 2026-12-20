'use client';

import { BookText, Clock, ListChecks, PlayCircle, ShieldAlert } from 'lucide-react';
import type { ExamSummaryLine } from '@/lib/exam-view';
import { QUESTION_STATUS_LEGEND } from './ExamPalette';

/**
 * The page a student reads before the clock starts: what the paper contains, how
 * each section is marked, and what the colours mean. Every figure comes from the
 * test itself, so it describes this paper, not an exam in general.
 */
export default function ExamInstructions({
  title, durationMinutes, mode, patternName, rows, totalQuestions, maxMarks, writtenQuestions, onStart,
}: {
  title: string;
  durationMinutes: number;
  mode: string;
  patternName: string | null;
  rows: ExamSummaryLine[];
  totalQuestions: number;
  maxMarks: number;
  writtenQuestions: number;
  onStart: () => void;
}) {
  const strict = mode === 'STRICT';
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-8 px-5 py-10">
        <header>
          <h1 className="font-display text-3xl font-semibold text-foreground">{title}</h1>
          <p className="mt-1 flex items-center gap-2 text-base font-bold text-muted-ink"><BookText className="h-4 w-4" aria-hidden />{patternName ? `Modelled on ${patternName}` : 'Examination'}</p>
        </header>

        <dl className="grid grid-cols-3 divide-x divide-border-subtle rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
          {[
            ['Duration', `${durationMinutes} min`],
            ['Questions', String(totalQuestions)],
            // A paper of only unmarked practice questions has no marks to show.
            ['Maximum marks', maxMarks > 0 ? String(maxMarks) : 'Not marked'],
          ].map(([label, value]) => (
            <div key={label} className="p-4 sm:px-6">
              <dt className="text-sm font-bold text-muted-ink">{label}</dt>
              <dd className="mt-1 text-2xl font-black tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>

        <section aria-labelledby="paper-structure">
          <h2 id="paper-structure" className="mb-3 flex items-center gap-2 font-display text-xl font-semibold text-foreground"><ListChecks className="h-5 w-5 text-muted-ink" aria-hidden /> The paper</h2>
          <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="bg-surface-muted text-sm font-bold text-muted-ink">
                <tr><th className="p-3">Section</th><th className="p-3">Questions</th><th className="p-3">Marking</th><th className="p-3 text-right">Marks</th></tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map(row => (
                  <tr key={row.title}>
                    <td className="p-3 font-black text-foreground">{row.title}</td>
                    <td className="p-3 tabular-nums text-foreground">{row.questions}{row.alternatives > 0 && <span className="ml-2 rounded-lg bg-surface-muted px-1.5 py-0.5 text-xs font-bold text-foreground">{row.alternatives} with an alternative</span>}{row.rule && <span className="ml-2 rounded-lg bg-indigo-50 px-1.5 py-0.5 text-xs font-bold text-indigo-800 dark:bg-brand/10 dark:text-brand">{row.rule}</span>}</td>
                    <td className="p-3 text-foreground">{row.marking}</td>
                    <td className="p-3 text-right font-black tabular-nums text-foreground">{row.maxMarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.some(row => row.rule) && <p className="mt-2 text-sm text-muted-ink">In an &ldquo;attempt any N&rdquo; section only the first N questions you answer are scored. The screen stops you answering more than N; clear an answer to change which ones count.</p>}
        </section>

        <section aria-labelledby="how-it-works" className="space-y-2.5 text-base text-foreground">
          <h2 id="how-it-works" className="flex items-center gap-2 font-display text-xl font-semibold text-foreground"><Clock className="h-5 w-5 text-muted-ink" aria-hidden /> How it works</h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>The timer runs for {durationMinutes} minutes and the paper is submitted automatically when it reaches zero. Your answers are kept on this device if the connection drops.</li>
            <li>Move between sections with the tabs. Each section has its own question numbers and counts.</li>
            <li>The panel beside the question shows where you are. {QUESTION_STATUS_LEGEND.map(item => item.label.toLowerCase()).join(', ')}.</li>
            <li><b>Save &amp; Continue</b> keeps your answer and moves on. <b>Mark for Review</b> flags a question to revisit; a question marked after you answered it is still scored.</li>
            <li>Numerical questions take a typed value; &ldquo;5&rdquo; and &ldquo;5.0&rdquo; are the same answer.</li>
          </ul>
        </section>

        {strict ? (
          <p className="flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <span>This paper runs in strict mode and in full screen. Switching tabs or leaving full screen gives a warning; the third warning submits the paper. Copying, pasting and printing are disabled.</span>
          </p>
        ) : (
          <p className="rounded-2xl border border-border-subtle bg-surface-muted p-4 text-sm text-foreground">This paper runs in practice mode: you can leave the tab without a warning. The timer and scoring are the same as in the real thing.</p>
        )}

        {writtenQuestions > 0 && (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            {writtenQuestions} question{writtenQuestions === 1 ? '' : 's'} in this paper need{writtenQuestions === 1 ? 's' : ''} a written answer. Type it in the box under the question; your teacher marks it after the exam, and your total is updated then.
          </p>
        )}

        <button type="button" onClick={onStart} className="app-primary min-h-12 w-full text-base">
          <PlayCircle className="h-5 w-5" aria-hidden /> Start Examination
        </button>
      </div>
    </div>
  );
}
