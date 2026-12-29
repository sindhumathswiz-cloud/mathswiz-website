'use client';

import { useEffect, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';

type Item = {
  questionId: string;
  attempts: number;
  difficultyIndex: number;
  discrimination: number | null;
  question: { content: string; topic: string | null; difficulty: string | null } | null;
};

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';

function discChip(d: number | null) {
  if (d === null) return { label: '—', cls: 'bg-surface-muted text-muted-ink' };
  const label = d.toFixed(2);
  if (d < 0.1) return { label, cls: 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300' };
  if (d < 0.3) return { label, cls: 'bg-amber-50 text-amber-800 dark:bg-accent-warm/10 dark:text-accent-warm' };
  return { label, cls: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' };
}

// Gap 5: per-question difficulty index + discrimination across the teacher's tests.
export default function TeacherItemAnalysis() {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    fetch('/api/teacher/item-analysis')
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]));
  }, []);

  return (
    <section aria-labelledby="item-analysis-title" className={`${PANEL} p-6`}>
      <h2 id="item-analysis-title" className="mb-1 flex items-center gap-2 font-display text-xl font-semibold text-foreground">
        <ScanSearch className="h-5 w-5 text-muted-ink" aria-hidden /> Question item-analysis
      </h2>
      <p className="mb-4 text-sm text-muted-ink">
        Across your tests. Difficulty is the share who got it right (low = hard). Discrimination is how well a question
        separates strong from weak students; below ~0.1 (shown in red) is worth a look. Hardest first.
      </p>
      {items === null ? (
        <p className="text-sm text-muted-ink">Loading&hellip;</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-ink">Not enough attempts yet to analyse questions.</p>
      ) : (
        <div className="space-y-3">
          {items.slice(0, 15).map((it) => {
            const chip = discChip(it.discrimination);
            return (
              <div key={it.questionId} className="rounded-xl border border-border-subtle bg-background p-4">
                <div className="text-sm text-foreground">
                  <MathRenderer content={it.question?.content ?? '(question unavailable)'} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <span className="text-muted-ink">
                    Attempts <b className="text-foreground tabular-nums">{it.attempts}</b>
                  </span>
                  <span className="flex items-center gap-2 text-muted-ink">
                    Difficulty
                    <span className="inline-block h-2 w-20 overflow-hidden rounded-full bg-surface-muted">
                      <span className="block h-full bg-brand" style={{ width: `${it.difficultyIndex}%` }} />
                    </span>
                    <b className="text-foreground tabular-nums">{it.difficultyIndex}%</b>
                  </span>
                  <span className="text-muted-ink">
                    Discrimination <span className={`ml-1 rounded-lg px-2 py-0.5 font-bold ${chip.cls}`}>{chip.label}</span>
                  </span>
                  {it.question?.topic && <span className="text-muted-ink">Topic <b className="text-foreground">{it.question.topic}</b></span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
