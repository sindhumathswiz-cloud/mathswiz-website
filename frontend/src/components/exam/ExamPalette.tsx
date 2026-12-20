'use client';

import type { ExamSection, ExamResponse, QuestionStatus } from '@/lib/exam-view';
import { slotRepresentatives, statusCounts } from '@/lib/exam-view';

export const QUESTION_STATUS_LEGEND: Array<{ status: QuestionStatus; label: string; swatch: string }> = [
  { status: 'ANSWERED', label: 'Answered', swatch: 'bg-emerald-500 border-emerald-600' },
  { status: 'NOT_ANSWERED', label: 'Not answered', swatch: 'bg-rose-500 border-rose-600' },
  { status: 'NOT_VISITED', label: 'Not visited', swatch: 'bg-white dark:bg-surface border-slate-300 dark:border-white/20' },
  { status: 'MARKED_FOR_REVIEW', label: 'Marked for review', swatch: 'bg-indigo-600 border-indigo-700' },
  { status: 'ANSWERED_AND_MARKED', label: 'Answered & marked', swatch: 'bg-indigo-600 border-indigo-700 ring-2 ring-emerald-400 ring-offset-1' },
];

const CELL: Record<QuestionStatus, string> = {
  ANSWERED: 'bg-emerald-500 text-white border-emerald-600',
  NOT_ANSWERED: 'bg-rose-500 text-white border-rose-600',
  NOT_VISITED: 'bg-surface text-foreground border-slate-300 dark:border-white/20',
  MARKED_FOR_REVIEW: 'bg-indigo-600 text-white border-indigo-700',
  ANSWERED_AND_MARKED: 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-emerald-400 ring-offset-1 dark:ring-offset-surface-muted',
};

/**
 * The question palette for the section being answered: a legend with live counts
 * (the five statuses a student actually needs) and a numbered grid. Numbers run
 * from 1 within the section, matching the "Question 3 of 20" in the header.
 */
export default function ExamPalette({
  section, responses, currentIndex, onGo, onOverview, onSubmit, submitting,
}: {
  section: ExamSection;
  responses: Record<string, ExamResponse | undefined>;
  currentIndex: number;
  onGo: (flatIndex: number) => void;
  onOverview: () => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const counts = statusCounts(slotRepresentatives(section, responses), responses);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border-subtle bg-surface p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-foreground">{section.title}</h3>
          <button type="button" onClick={onOverview} className="min-h-10 rounded-lg px-2 text-sm font-bold text-brand underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline focus-visible:outline-2 focus-visible:outline-focus">Overview</button>
        </div>
        <ul className="grid grid-cols-1 gap-2 text-sm font-bold text-muted-ink sm:grid-cols-2">
          {QUESTION_STATUS_LEGEND.map(item => (
            <li key={item.status} className="flex items-center gap-2">
              <span className={`h-4 w-4 shrink-0 rounded border ${item.swatch}`} aria-hidden />
              <span className="flex-1">{item.label}</span>
              <span className="tabular-nums text-foreground">{counts[item.status]}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="grid grid-cols-5 gap-2.5" role="group" aria-label={`${section.title} questions`}>
          {section.questionIds.map((id, offset) => {
            const flatIndex = section.startIndex + offset;
            const status = responses[id]?.status ?? 'NOT_VISITED';
            const current = flatIndex === currentIndex;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onGo(flatIndex)}
                aria-label={`Question ${offset + 1}, ${QUESTION_STATUS_LEGEND.find(item => item.status === status)?.label.toLowerCase()}${section.choiceGroups[id] ? ', has an alternative' : ''}`}
                title={section.choiceGroups[id] ? 'Internal choice: answer this or its alternative' : undefined}
                aria-current={current ? 'true' : undefined}
                className={`flex aspect-square min-h-10 items-center justify-center rounded-lg border-2 text-sm font-black tabular-nums transition-[opacity,transform] duration-[var(--dur-micro)] hover:opacity-85 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${CELL[status]} ${section.choiceGroups[id] ? '!border-dashed' : ''} ${current ? 'outline outline-2 outline-offset-2 outline-foreground' : ''}`}
              >
                {offset + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border-subtle bg-surface p-5">
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting}
          className="app-secondary w-full"
        >
          Review &amp; Submit
        </button>
      </div>
    </div>
  );
}
