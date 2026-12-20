'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import { parseQuestionOptions } from '@/lib/arena-answer';
import { readJsonResponse } from '@/lib/http-json';

/**
 * Minimal "show question, pick option, submit, show result" card shared by
 * the learning path's guided-practice and timed-quiz stages. Correctness is
 * always determined server-side by the existing /api/student/practice/submit
 * route (never trusted from the client) -- this component just renders and
 * calls it, then reports the result back via onAnswered.
 */
export default function LearningPathQuestionCard({
  question,
  onAnswered,
  autoAdvanceMs = 1400,
}: {
  question: { id: string; content: string; options: unknown; correctAnswer?: string };
  // null means "skipped, no correctness signal" -- matches Practice
  // Arena's own skip semantics (neither helps nor hurts).
  onAnswered: (isCorrect: boolean | null) => void;
  autoAdvanceMs?: number;
}) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [startTime, setStartTime] = useState(Date.now());

  useEffect(() => {
    setSelectedOption(null);
    setIsSubmitted(false);
    setStartTime(Date.now());
  }, [question.id]);

  const options = parseQuestionOptions(question.options);

  const submit = async () => {
    if (!selectedOption || submitting) return;
    setSubmitting(true);
    try {
      const timeSpent = Math.round((Date.now() - startTime) / 1000);
      const response = await fetch('/api/student/practice/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: question.id, selectedOption, timeSpent }),
      });
      const data = await readJsonResponse<{ isCorrect?: boolean }>(response);
      const correct = !!data?.isCorrect;
      setIsCorrect(correct);
      setIsSubmitted(true);
      setTimeout(() => onAnswered(correct), autoAdvanceMs);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6 md:p-8">
      <div className="mb-6 text-lg font-bold text-foreground"><MathRenderer content={question.content} /><QuestionFigures questionId={question.id} /></div>
      {options.length === 0 && (
        <p role="alert" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          This question has an invalid or incomplete option list. You can skip it safely.
        </p>
      )}
      <div className="space-y-3" role="group" aria-label="Answer options">
        {options.map((opt, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const selected = selectedOption === letter;
          const correct = isSubmitted && letter === question.correctAnswer;
          const wrong = isSubmitted && selected && letter !== question.correctAnswer;
          return (
            <button
              type="button"
              key={letter}
              data-testid={`option-${letter}`}
              aria-pressed={selected}
              disabled={isSubmitted}
              onClick={() => !isSubmitted && setSelectedOption(letter)}
              className={`flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default ${
                correct ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10' : wrong ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/10' : selected ? 'border-foreground bg-surface-muted' : 'border-border-subtle hover:border-foreground/40 hover:bg-surface-muted active:bg-border-subtle'
              }`}
            >
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${selected ? 'bg-foreground text-background' : 'bg-surface-muted text-muted-ink'}`}>
                {letter}
              </span>
              <span className="text-foreground"><MathRenderer content={opt} /></span>
            </button>
          );
        })}
      </div>
      {!isSubmitted && options.length === 0 ? (
        <button
          type="button"
          onClick={() => onAnswered(null)}
          className="app-secondary mt-6 w-full"
        >
          Skip Invalid Question
        </button>
      ) : !isSubmitted ? (
        <button
          type="button"
          data-testid="submit-answer"
          onClick={submit}
          disabled={!selectedOption || submitting}
          className="app-primary mt-6 w-full"
        >
          {submitting ? <Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-label="Submitting" /> : 'Submit'}
        </button>
      ) : (
        <p role="status" className={`mt-6 flex items-center gap-3 rounded-2xl p-4 font-bold ${isCorrect ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300'}`}>
          {isCorrect ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> : <XCircle className="h-5 w-5" aria-hidden="true" />}
          {isCorrect ? 'Correct!' : 'Not quite, moving on.'}
        </p>
      )}
    </div>
  );
}
