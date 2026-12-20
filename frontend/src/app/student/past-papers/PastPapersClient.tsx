'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ClipboardList, FileClock, Loader2, Timer, X } from 'lucide-react';
import toast from 'react-hot-toast';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import AskDoubtButton from '@/components/doubts/AskDoubtButton';
import { readJsonResponse } from '@/lib/http-json';
import { pastPaperLabel } from '@/lib/past-paper';
import { questionTypeLabel } from '@/lib/exam-view';
import { Screen, ScreenHeader, EmptyState, ErrorState, getJson, RowsSkeleton, PANEL, TAG } from '../_components/screen';

type Facets = { exams: Array<{ exam: string; count: number }>; years: Array<{ year: number; count: number }>; chapters: Array<{ chapter: string; count: number }> };
type BankQuestion = { id: string; content: string; options: string[]; type: string; difficulty: string; chapter: string | null; exam: string; year: number; session: string | null; hasSolution: boolean };
type Solution = { correctAnswer: string | null; explanation: string | null };

const chip = (on: boolean) =>
  `min-h-10 rounded-full border px-3.5 text-sm font-bold transition-[background-color,border-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px ${on
    ? 'border-foreground bg-foreground text-background'
    : 'border-border-subtle bg-surface text-foreground hover:border-slate-400 hover:bg-surface-muted'}`;

const FACET_HEAD = 'mb-2 flex items-center justify-between gap-2 text-sm font-bold text-muted-ink';
const CLEAR = 'min-h-8 rounded-lg px-2 text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus';

export default function PastPapersClient() {
  const router = useRouter();
  const [exam, setExam] = useState<string | null>(null);
  const [years, setYears] = useState<number[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  // The query the list on screen belongs to: while it differs from the current one, a new page is loading.
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [solutions, setSolutions] = useState<Record<string, Solution | 'loading'>>({});
  const [builderOpen, setBuilderOpen] = useState(false);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (exam) params.set('exam', exam);
    years.forEach((y) => params.append('year', String(y)));
    chapters.forEach((c) => params.append('chapter', c));
    params.set('page', String(page));
    return params.toString();
  }, [exam, years, chapters, page]);

  useEffect(() => {
    let cancelled = false;
    getJson(`/api/student/past-papers?${query}`)
      .then((data) => {
        if (cancelled) return;
        setFailedQuery(null);
        setFacets(data.facets ?? null);
        setQuestions(data.questions ?? []);
        setTotal(data.total ?? 0);
        setPageSize(data.pageSize ?? 20);
        // The first visit lands on the exam with the most questions.
        if (!exam && data.facets?.exams?.length) setExam(data.facets.exams[0].exam);
      })
      .catch(() => { if (!cancelled) setFailedQuery(query); })
      .finally(() => !cancelled && setLoadedQuery(query));
    return () => { cancelled = true; };
  }, [query, reloads]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => { setLoadedQuery(null); setReloads((n) => n + 1); };

  const chooseExam = (next: string) => { setExam(next); setYears([]); setChapters([]); setPage(1); };
  const toggleYear = (year: number) => { setYears((ys) => ys.includes(year) ? ys.filter((y) => y !== year) : [...ys, year]); setPage(1); };
  const toggleChapter = (chapter: string) => { setChapters((cs) => cs.includes(chapter) ? cs.filter((c) => c !== chapter) : [...cs, chapter]); setPage(1); };

  const showSolution = useCallback(async (id: string) => {
    if (solutions[id] && solutions[id] !== 'loading') { setSolutions((s) => { const next = { ...s }; delete next[id]; return next; }); return; }
    setSolutions((s) => ({ ...s, [id]: 'loading' }));
    const response = await fetch(`/api/student/past-papers/${id}/solution`);
    const body = await readJsonResponse<Solution & { error?: string }>(response);
    if (!response.ok || !body) {
      toast.error(body?.error || 'Could not load the solution.');
      setSolutions((s) => { const next = { ...s }; delete next[id]; return next; });
      return;
    }
    setSolutions((s) => ({ ...s, [id]: body }));
  }, [solutions]);

  const loading = loadedQuery !== query;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <Screen width="max-w-6xl">
      <ScreenHeader
        title="Past Papers"
        description="Questions from real board and entrance papers, by year and chapter."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
        actions={
          <button type="button" onClick={() => setBuilderOpen(true)} disabled={!exam || total === 0} className="app-primary">
            <ClipboardList className="h-4 w-4" aria-hidden />Make my own test
          </button>
        }
      />

      {facets && facets.exams.length === 0 && !loading ? (
        <EmptyState icon={FileClock} title="No past-paper questions yet. They appear here as Sindhu adds them." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
          <section aria-label="Filters" className={`${PANEL} space-y-5 p-5 lg:sticky lg:top-6`}>
            <div>
              <p className={FACET_HEAD}>Exam</p>
              <div className="flex flex-wrap gap-2">
                {facets?.exams.map((e) => (
                  <button key={e.exam} type="button" className={chip(exam === e.exam)} aria-pressed={exam === e.exam} onClick={() => chooseExam(e.exam)}>
                    {e.exam} <span className="font-medium opacity-75 tabular-nums">({e.count})</span>
                  </button>
                ))}
              </div>
            </div>
            {facets && facets.years.length > 0 && (
              <div>
                <p className={FACET_HEAD}>Year {years.length > 0 && <button type="button" className={CLEAR} onClick={() => { setYears([]); setPage(1); }}>clear</button>}</p>
                <div className="flex flex-wrap gap-2">
                  {facets.years.map((y) => (
                    <button key={y.year} type="button" className={chip(years.includes(y.year))} aria-pressed={years.includes(y.year)} onClick={() => toggleYear(y.year)}>
                      {y.year} <span className="font-medium opacity-75 tabular-nums">({y.count})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {facets && facets.chapters.length > 0 && (
              <div>
                <p className={FACET_HEAD}>Chapter {chapters.length > 0 && <button type="button" className={CLEAR} onClick={() => { setChapters([]); setPage(1); }}>clear</button>}</p>
                <div className="flex flex-wrap gap-2">
                  {facets.chapters.map((c) => (
                    <button key={c.chapter} type="button" className={chip(chapters.includes(c.chapter))} aria-pressed={chapters.includes(c.chapter)} onClick={() => toggleChapter(c.chapter)}>
                      {c.chapter} <span className="font-medium opacity-75 tabular-nums">({c.count})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <div className="min-w-0">
            <p className="mb-3 text-sm font-bold text-muted-ink tabular-nums" aria-live="polite">{loading ? 'Loading…' : `${total.toLocaleString('en-IN')} question${total === 1 ? '' : 's'}`}</p>

            {loading ? (
              <RowsSkeleton rows={3} label="Loading questions" />
            ) : failedQuery === query ? (
              <ErrorState message="Could not load the past papers. Check your connection." onRetry={retry} />
            ) : questions.length === 0 ? (
              <EmptyState title="No questions match these filters." detail="Clear a year or a chapter to see more." />
            ) : (
              <ol className={`${PANEL} divide-y divide-border-subtle`}>
                {questions.map((q, index) => {
                  const solution = solutions[q.id];
                  return (
                    <li key={q.id} className="p-5 sm:p-6">
                      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-black text-foreground tabular-nums">Q{(page - 1) * pageSize + index + 1}</span>
                        <span className={TAG}>{pastPaperLabel({ exam: q.exam, year: q.year, session: q.session })}</span>
                        {q.chapter && <span className="font-bold text-muted-ink">{q.chapter}</span>}
                        <span className="text-muted-ink">{questionTypeLabel(q.type)}</span>
                      </div>
                      <div className="text-foreground"><MathRenderer content={q.content} /></div>
                      <QuestionFigures questionId={q.id} className="mt-3" />
                      {q.options.length > 0 && (
                        <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                          {q.options.map((option, i) => (
                            <li key={i} className="flex gap-2 rounded-xl bg-surface-muted px-3 py-2 text-sm">
                              <span className="font-black text-muted-ink">{String.fromCharCode(65 + i)}.</span>
                              <MathRenderer content={option} />
                            </li>
                          ))}
                        </ol>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        {q.hasSolution && (
                          <button type="button" onClick={() => showSolution(q.id)} disabled={solution === 'loading'} className="app-secondary" aria-expanded={!!solution && solution !== 'loading'}>
                            {solution && solution !== 'loading' ? 'Hide solution' : solution === 'loading' ? 'Loading…' : 'Show answer and solution'}
                          </button>
                        )}
                        <AskDoubtButton questionId={q.id} />
                      </div>
                      {solution && solution !== 'loading' && (
                        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-foreground dark:border-emerald-400/20 dark:bg-emerald-400/10">
                          {solution.correctAnswer && <p className="mb-2 font-bold">Answer: <MathRenderer content={solution.correctAnswer} /></p>}
                          {solution.explanation ? <MathRenderer content={solution.explanation} /> : <p className="text-muted-ink">No worked solution is printed for this question.</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {pages > 1 && !loading && (
              <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4">
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="app-secondary px-4"><ChevronLeft className="h-4 w-4" aria-hidden />Previous</button>
                <span className="text-sm font-bold text-muted-ink tabular-nums">Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="app-secondary px-4">Next<ChevronRight className="h-4 w-4" aria-hidden /></button>
              </nav>
            )}
          </div>
        </div>
      )}

      {builderOpen && exam && (
        <TestBuilder exam={exam} years={years} chapters={chapters} available={total} onClose={() => setBuilderOpen(false)}
          onBuilt={(testId) => router.push(`/student/tests/${testId}/take`)} />
      )}
    </Screen>
  );
}

function TestBuilder({ exam, years, chapters, available, onClose, onBuilt }: {
  exam: string; years: number[]; chapters: string[]; available: number; onClose: () => void; onBuilt: (testId: string) => void;
}) {
  const [count, setCount] = useState(Math.min(15, Math.max(3, available)));
  const [includeWritten, setIncludeWritten] = useState(exam === 'CBSE');
  const [duration, setDuration] = useState('');
  const [building, setBuilding] = useState(false);

  const build = async () => {
    setBuilding(true);
    try {
      const response = await fetch('/api/student/past-papers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam, years, chapters, count, includeWritten, durationMinutes: duration ? Number(duration) : null }),
      });
      const body = await readJsonResponse<{ testId?: string; error?: string }>(response);
      if (!response.ok || !body?.testId) { toast.error(body?.error || 'Could not build the test.'); return; }
      toast.success('Test ready. Good luck!');
      onBuilt(body.testId);
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="builder-title" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="builder-title" className="font-display text-xl font-semibold text-foreground">Make my own test</h2>
            <p className="mt-1 text-sm text-muted-ink">
              {exam} · {years.length ? [...years].sort().join(', ') : 'all years'} · {chapters.length ? chapters.join(', ') : 'all chapters'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-focus"><X className="h-5 w-5" aria-hidden /></button>
        </div>
        <label htmlFor="test-count" className="block text-sm font-bold text-foreground">Number of questions</label>
        <input id="test-count" type="number" min={3} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))}
          className="app-field mt-1" />
        <label className="mt-4 flex items-start gap-3 text-sm text-foreground">
          <input type="checkbox" checked={includeWritten} onChange={(e) => setIncludeWritten(e.target.checked)} className="mt-1 h-4 w-4" />
          <span><span className="font-bold">Include written answers.</span> They aren&apos;t marked: you compare your answer with the printed solution afterwards.</span>
        </label>
        <label htmlFor="test-duration" className="mt-4 block text-sm font-bold text-foreground">Time limit in minutes <span className="font-medium text-muted-ink">(leave empty to set it from the questions)</span></label>
        <input id="test-duration" type="number" min={5} max={240} value={duration} placeholder="Automatic" onChange={(e) => setDuration(e.target.value)}
          className="app-field mt-1" />
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-ink"><Timer className="h-4 w-4" aria-hidden />It runs like the real exam: one attempt, timed, on the exam screen.</p>
        <button type="button" onClick={build} disabled={building || count < 3}
          className="app-primary mt-5 w-full">
          {building ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <ClipboardList className="h-4 w-4" aria-hidden />}Start the test
        </button>
      </div>
    </div>
  );
}
