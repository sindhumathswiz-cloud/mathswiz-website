'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, FileUp, Loader2, Trash2, Undo2 } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';

type Question = {
  printedNumber: string;
  content: string;
  options: string[];
  type: string;
  correctAnswer: string;
  explanation: string;
  removed?: boolean;
};

const PANEL = 'rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6';
const LETTERS = 'ABCDEFGHIJ';

export default function FromPdfClient() {
  const router = useRouter();
  const [paper, setPaper] = useState<File | null>(null);
  const [solutions, setSolutions] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [method, setMethod] = useState<'patterns' | 'ai' | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [title, setTitle] = useState('');
  const [className, setClassName] = useState('Class 12');
  const [duration, setDuration] = useState('60');
  const [marks, setMarks] = useState('4');
  const [negative, setNegative] = useState('1');

  const kept = questions.filter((q) => !q.removed);
  const missingAnswers = kept.filter((q) => q.options.length > 0 && !q.correctAnswer).length;

  const read = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paper) return;
    setError('');
    setReading(true);
    try {
      const form = new FormData();
      form.append('paper', paper);
      if (solutions) form.append('solutions', solutions);
      const res = await fetch('/api/teacher/tests/from-pdf', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'The PDF could not be read.');
      setQuestions(data.questions);
      setMethod(data.method);
      if (!title) setTitle(paper.name.replace(/\.pdf$/i, ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The PDF could not be read.');
    } finally {
      setReading(false);
    }
  };

  const update = (index: number, patch: Partial<Question>) =>
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, ...patch } : q)));

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/teacher/tests/from-pdf/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, className,
          duration: parseInt(duration, 10),
          marksPerQuestion: parseFloat(marks),
          negativeMarks: parseFloat(negative),
          questions: kept,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'The test could not be saved.');
      // Scheduling and choosing a batch or students happen on the test's Assign page.
      router.push(`/teacher/tests/${data.testId}/assign`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The test could not be saved.');
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-sm text-muted-ink">
        <Link href="/teacher/tests" className="hover:text-foreground">Tests</Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <span className="text-foreground">Test from a PDF</span>
      </nav>
      <h1 className="font-display text-3xl font-semibold text-foreground">Make a test from a PDF</h1>
      <p className="mt-1 mb-6 text-muted-ink">
        Upload a question paper, and its solutions or answer key if you have them. You check every question before the test is saved.
      </p>

      {error && <p role="alert" className="mb-4 rounded-2xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-800 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300">{error}</p>}

      {questions.length === 0 ? (
        <form onSubmit={read} className={PANEL}>
          <label htmlFor="paper-pdf" className="mb-1.5 block text-sm font-bold text-foreground">Question paper (PDF)</label>
          <input id="paper-pdf" type="file" accept="application/pdf,.pdf" required onChange={(e) => setPaper(e.target.files?.[0] ?? null)} className="app-field mb-4" />
          <label htmlFor="solutions-pdf" className="mb-1.5 block text-sm font-bold text-foreground">Solutions or answer key (PDF, optional)</label>
          <input id="solutions-pdf" type="file" accept="application/pdf,.pdf" onChange={(e) => setSolutions(e.target.files?.[0] ?? null)} className="app-field mb-4" />
          <button type="submit" disabled={!paper || reading} className="app-primary">
            {reading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <FileUp className="h-4 w-4" aria-hidden />}
            {reading ? 'Reading the PDF… this can take a few minutes' : 'Read the paper'}
          </button>
        </form>
      ) : (
        <>
          <div className={`${PANEL} mb-6`}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="sm:col-span-2">
                <label htmlFor="test-title" className="mb-1.5 block text-sm font-bold text-foreground">Test title</label>
                <input id="test-title" value={title} onChange={(e) => setTitle(e.target.value)} className="app-field" />
              </div>
              <div>
                <label htmlFor="test-class" className="mb-1.5 block text-sm font-bold text-foreground">Class</label>
                <select id="test-class" value={className} onChange={(e) => setClassName(e.target.value)} className="app-field">
                  <option>Class 11</option>
                  <option>Class 12</option>
                </select>
              </div>
              <div>
                <label htmlFor="test-duration" className="mb-1.5 block text-sm font-bold text-foreground">Minutes</label>
                <input id="test-duration" type="number" min={5} max={600} value={duration} onChange={(e) => setDuration(e.target.value)} className="app-field" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="test-marks" className="mb-1.5 block text-sm font-bold text-foreground">Marks</label>
                  <input id="test-marks" type="number" min={0.5} step={0.5} value={marks} onChange={(e) => setMarks(e.target.value)} className="app-field" />
                </div>
                <div>
                  <label htmlFor="test-negative" className="mb-1.5 block text-sm font-bold text-foreground">Minus</label>
                  <input id="test-negative" type="number" min={0} step={0.25} value={negative} onChange={(e) => setNegative(e.target.value)} className="app-field" />
                </div>
              </div>
            </div>
            <p className="mt-4 text-sm text-muted-ink">
              {kept.length} question{kept.length === 1 ? '' : 's'} kept
              {method === 'ai' ? ', read by AI: check each one against the paper.' : ', read from the paper’s numbering.'}
              {missingAnswers > 0 && <span className="font-bold text-amber-700 dark:text-amber-300"> {missingAnswers} multiple-choice question{missingAnswers === 1 ? ' has' : 's have'} no answer yet: choose it below, or it cannot be marked automatically.</span>}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={save} disabled={saving || kept.length === 0 || !title.trim()} className="app-primary">
                {saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}
                Save test and choose who gets it
              </button>
              <button type="button" onClick={() => { setQuestions([]); setMethod(null); }} disabled={saving} className="app-secondary">Start again</button>
            </div>
          </div>

          <ol className="space-y-4">
            {questions.map((q, i) => (
              <li key={i} className={`${PANEL} ${q.removed ? 'opacity-50' : ''}`}>
                <div className="mb-3 flex items-start justify-between gap-3">
                  <span className="text-sm font-bold text-muted-ink">Q{q.printedNumber || i + 1}</span>
                  <button type="button" onClick={() => update(i, { removed: !q.removed })} className="app-secondary" aria-label={q.removed ? `Keep question ${q.printedNumber || i + 1}` : `Remove question ${q.printedNumber || i + 1}`}>
                    {q.removed ? <Undo2 className="h-4 w-4" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
                    {q.removed ? 'Keep' : 'Remove'}
                  </button>
                </div>
                <div className="text-foreground"><MathRenderer content={q.content} /></div>
                {q.options.length > 0 && (
                  <ol className="mt-3 space-y-1">
                    {q.options.map((option, j) => (
                      <li key={j} className="flex gap-2 text-foreground"><span className="font-bold">({LETTERS[j]})</span><MathRenderer content={option} /></li>
                    ))}
                  </ol>
                )}
                {!q.removed && (
                  <div className="mt-4">
                    <label htmlFor={`answer-${i}`} className="mb-1.5 block text-sm font-bold text-foreground">
                      {q.options.length > 0 ? 'Correct option' : 'Answer (optional; you mark written answers yourself)'}
                    </label>
                    {q.options.length > 0 ? (
                      <select id={`answer-${i}`} value={q.correctAnswer} onChange={(e) => update(i, { correctAnswer: e.target.value })} className="app-field max-w-xs">
                        <option value="">Not set</option>
                        {q.options.map((_, j) => <option key={j} value={LETTERS[j]}>{LETTERS[j]}</option>)}
                      </select>
                    ) : (
                      <input id={`answer-${i}`} value={q.correctAnswer} onChange={(e) => update(i, { correctAnswer: e.target.value })} className="app-field" />
                    )}
                  </div>
                )}
                {q.explanation && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-bold text-foreground">Printed solution</summary>
                    <div className="mt-2 text-foreground"><MathRenderer content={q.explanation} /></div>
                  </details>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
