'use client';

import { AlertTriangle, Loader2, Send } from 'lucide-react';
import type { SummaryRow } from '@/lib/exam-view';
import { submitWarnings } from '@/lib/exam-view';

/**
 * What the student is about to hand in, section by section, before anything is
 * sent. Replaces a bare browser confirm(): the numbers are the point, because an
 * unanswered question or an unreviewed mark is easy to miss on a long paper.
 */
export default function SubmitSummary({
  rows, secondsLeft, submitting, onBack, onSubmit,
}: {
  rows: SummaryRow[];
  secondsLeft: number;
  submitting: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const warnings = submitWarnings(rows);
  const minutes = Math.ceil(secondsLeft / 60);
  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-labelledby="submit-summary-title">
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
        <header className="border-b border-border-subtle p-6">
          <h2 id="submit-summary-title" className="font-display text-2xl font-semibold text-foreground">Review your paper</h2>
          <p className="mt-1 text-sm text-muted-ink">{minutes > 0 ? `${minutes} minute${minutes === 1 ? '' : 's'} left.` : 'Time is up.'} Once you submit, your answers are final.</p>
        </header>

        <div className="min-h-0 flex-1 overflow-auto p-6">
          <div className="overflow-x-auto rounded-2xl border border-border-subtle">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="bg-surface-muted text-sm font-bold text-muted-ink">
                <tr>
                  <th className="p-3">Section</th><th className="p-3 text-right">Questions</th><th className="p-3 text-right">Answered</th>
                  <th className="p-3 text-right">Not answered</th><th className="p-3 text-right">Not visited</th><th className="p-3 text-right">Marked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map(row => (
                  <tr key={row.sectionId} className="tabular-nums">
                    <td className="p-3 font-black text-foreground">{row.title}{row.attemptLimit ? <span className="ml-2 text-xs font-bold text-brand">attempt any {row.attemptLimit}</span> : null}</td>
                    <td className="p-3 text-right">{row.total}</td>
                    <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">{row.attempted}</td>
                    <td className="p-3 text-right">{row.counts.NOT_ANSWERED}</td>
                    <td className="p-3 text-right">{row.counts.NOT_VISITED}</td>
                    <td className="p-3 text-right">{row.counts.MARKED_FOR_REVIEW + row.counts.ANSWERED_AND_MARKED}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {warnings.length > 0 && (
            <ul className="mt-4 space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              {warnings.map(line => <li key={line} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {line}</li>)}
            </ul>
          )}
        </div>

        <footer className="flex flex-wrap justify-end gap-3 border-t border-border-subtle p-6">
          <button type="button" onClick={onBack} disabled={submitting} className="app-secondary">Back to the paper</button>
          <button type="button" onClick={onSubmit} disabled={submitting} className="app-primary">
            {submitting ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />} Submit exam
          </button>
        </footer>
      </div>
    </div>
  );
}
