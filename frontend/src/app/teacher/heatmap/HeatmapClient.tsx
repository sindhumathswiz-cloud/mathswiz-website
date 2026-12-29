'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import TeacherAssignmentFunnel from '@/components/analytics/TeacherAssignmentFunnel';
import TeacherItemAnalysis from '@/components/analytics/TeacherItemAnalysis';

type Batch = { id: string; name: string };
type TopicHeat = { topic: string; avgMastery: number; studentCount: number };
type WrongAnswerQ = {
  questionId: string; content: string; topic: string | null; correctAnswer: string | null;
  wrongOptionBreakdown: { option: string; count: number }[]; totalWrong: number;
};
type AtRiskStudent = { id: string; firstName: string | null; lastName: string | null; weakTopicCount: number; avgMasteryAcrossWeakTopics: number };

function heatColor(avgMastery: number): string {
  if (avgMastery < 40) return 'bg-rose-500';
  if (avgMastery < 70) return 'bg-amber-500';
  return 'bg-emerald-500';
}

export default function TeacherHeatmapPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState('');
  const [topics, setTopics] = useState<TopicHeat[]>([]);
  const [wrongAnswers, setWrongAnswers] = useState<WrongAnswerQ[]>([]);
  const [atRisk, setAtRisk] = useState<AtRiskStudent[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/teacher/batches').then((r) => r.json()).then((data) => {
      const list = Array.isArray(data) ? data : [];
      setBatches(list);
      if (list.length > 0) setBatchId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!batchId) return;
    setLoading(true);
    Promise.all([
      fetch(`/api/teacher/heatmap/topics?batchId=${batchId}`).then((r) => r.json()),
      fetch(`/api/teacher/heatmap/wrong-answers?batchId=${batchId}`).then((r) => r.json()),
      fetch(`/api/teacher/heatmap/students-at-risk?batchId=${batchId}`).then((r) => r.json()),
    ]).then(([t, w, s]) => {
      setTopics(t.topics || []);
      setWrongAnswers(w.questions || []);
      setAtRisk(s.students || []);
    }).finally(() => setLoading(false));
  }, [batchId]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-sm text-muted-ink">
        <Link href="/teacher/dashboard" className="rounded-md font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Dashboard</Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <span aria-current="page" className="text-foreground">Class Heatmap</span>
      </nav>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Class Heatmap</h1>
          <p className="mt-1 text-muted-ink">Weak topics, common wrong answers, and students who need support.</p>
        </div>
        <label className="text-sm font-bold text-muted-ink">
          Batch
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="app-field mt-1 min-w-56 font-bold">
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3" aria-busy="true" aria-label="Loading heatmap">
          <div className={`${PANEL} h-80 motion-safe:animate-pulse lg:col-span-2`} />
          <div className={`${PANEL} h-48 motion-safe:animate-pulse`} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section aria-labelledby="heat-grid" className={`${PANEL} p-6`}>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="heat-grid" className="font-display text-xl font-semibold text-foreground">Topic mastery heat grid</h2>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-ink">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-rose-500" aria-hidden />Below 40%</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-amber-500" aria-hidden />40 to 69%</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-emerald-500" aria-hidden />70% and up</span>
                </p>
              </div>
              {topics.length === 0 ? (
                <p className="text-sm text-muted-ink">No mastery data yet for this batch.</p>
              ) : (
                <div className="space-y-4">
                  {topics.map((t) => (
                    <div key={t.topic}>
                      <div className="mb-1 flex justify-between gap-3 text-sm font-bold text-foreground">
                        <span className="min-w-0">{t.topic}</span>
                        <span className="shrink-0 tabular-nums text-muted-ink">{t.avgMastery}% · {t.studentCount} rows</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-surface-muted">
                        <div className={`h-full ${heatColor(t.avgMastery)}`} style={{ width: `${t.avgMastery}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="wrong-answers" className={`${PANEL} p-6`}>
              <h2 id="wrong-answers" className="mb-4 font-display text-xl font-semibold text-foreground">Common wrong answers</h2>
              {wrongAnswers.length === 0 ? (
                <p className="text-sm text-muted-ink">No incorrect responses recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {wrongAnswers.slice(0, 10).map((q) => (
                    <div key={q.questionId} className="rounded-xl border border-border-subtle bg-background p-4">
                      <div className="mb-3 text-sm text-foreground"><MathRenderer content={q.content} /><QuestionFigures questionId={q.questionId} /></div>
                      <div className="flex flex-wrap gap-2 text-sm font-bold">
                        {q.wrongOptionBreakdown.map((o) => (
                          <span key={o.option} className="rounded-lg bg-rose-50 px-2 py-1 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
                            Chose {o.option} × {o.count}
                          </span>
                        ))}
                        {q.correctAnswer && <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">Correct: {q.correctAnswer}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section aria-labelledby="needing-support" className={`${PANEL} h-fit p-6`}>
            <h2 id="needing-support" className="mb-4 font-display text-xl font-semibold text-foreground">Students needing support</h2>
            {atRisk.length === 0 ? (
              <p className="text-sm text-muted-ink">No students below the mastery threshold right now.</p>
            ) : (
              <div className="space-y-3">
                {atRisk.map((s) => (
                  <div key={s.id} className="rounded-lg border border-border-subtle bg-background p-3">
                    <p className="text-sm font-bold text-foreground">{s.firstName} {s.lastName}</p>
                    <p className="mt-0.5 text-sm text-muted-ink">{s.weakTopicCount} weak topic{s.weakTopicCount === 1 ? '' : 's'} · avg {s.avgMasteryAcrossWeakTopics}%</p>
                    <Link href="/teacher/interventions" className="mt-2 inline-flex min-h-10 items-center rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                      Assign support →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <div className="mt-6 space-y-6">
        <TeacherAssignmentFunnel />
        <TeacherItemAnalysis />
      </div>
    </div>
  );
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
