'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronLeft, ChevronRight, ClipboardList, FileClock, Loader2, Timer, X } from 'lucide-react';
import toast from 'react-hot-toast';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import AskDoubtButton from '@/components/doubts/AskDoubtButton';
import { readJsonResponse } from '@/lib/http-json';
import { pastPaperLabel } from '@/lib/past-paper';
import { questionTypeLabel } from '@/lib/exam-view';

type Facets = { exams: Array<{ exam: string; count: number }>; years: Array<{ year: number; count: number }>; chapters: Array<{ chapter: string; count: number }> };
type BankQuestion = { id: string; content: string; options: string[]; type: string; difficulty: string; chapter: string | null; exam: string; year: number; session: string | null; hasSolution: boolean };
type Solution = { correctAnswer: string | null; explanation: string | null };

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 ${on
    ? 'border-indigo-600 bg-indigo-600 text-white dark:border-brand dark:bg-brand'
    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-white/10 dark:bg-surface dark:text-slate-200'}`;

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
    fetch(`/api/student/past-papers?${query}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setFacets(data.facets ?? null);
        setQuestions(data.questions ?? []);
        setTotal(data.total ?? 0);
        setPageSize(data.pageSize ?? 20);
        // The first visit lands on the exam with the most questions.
        if (!exam && data.facets?.exams?.length) setExam(data.facets.exams[0].exam);
      })
      .catch(() => !cancelled && toast.error('Could not load the past papers. Check your connection and try again.'))
      .finally(() => !cancelled && setLoadedQuery(query));
    return () => { cancelled = true; };
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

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
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/student/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-indigo-700 dark:text-brand">
          <ArrowLeft className="h-4 w-4" />Student dashboard
        </Link>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileClock className="mt-1 h-9 w-9 shrink-0 text-indigo-600 dark:text-brand" />
            <div>
              <h1 className="font-display text-3xl font-black text-slate-900 dark:text-white">Past Papers</h1>
              <p className="text-slate-600 dark:text-slate-400">Questions from real board and entrance papers, by year and chapter.</p>
            </div>
          </div>
          <button type="button" onClick={() => setBuilderOpen(true)} disabled={!exam || total === 0}
            className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-sm font-black text-white shadow-lg shadow-amber-200 transition-colors hover:bg-amber-600 disabled:opacity-50 dark:bg-accent-warm dark:shadow-none">
            <ClipboardList className="h-4 w-4" />Make my own test
          </button>
        </div>

        {facets && facets.exams.length === 0 && !loading ? (
          <div className="rounded-3xl border border-dashed bg-white p-12 text-center font-bold text-slate-600 dark:border-white/10 dark:bg-surface dark:text-slate-400">
            No past-paper questions yet. They appear here as Sindhu adds them.
          </div>
        ) : (
          <>
            <section aria-label="Filters" className="mb-6 space-y-4 rounded-2xl border bg-white p-5 dark:border-white/10 dark:bg-surface">
              <div>
                <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Exam</p>
                <div className="flex flex-wrap gap-2">
                  {facets?.exams.map((e) => (
                    <button key={e.exam} type="button" className={chip(exam === e.exam)} aria-pressed={exam === e.exam} onClick={() => chooseExam(e.exam)}>
                      {e.exam} <span className="opacity-70">({e.count})</span>
                    </button>
                  ))}
                </div>
              </div>
              {facets && facets.years.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Year {years.length > 0 && <button type="button" className="ml-2 normal-case tracking-normal text-indigo-600 underline dark:text-brand" onClick={() => { setYears([]); setPage(1); }}>clear</button>}</p>
                  <div className="flex flex-wrap gap-2">
                    {facets.years.map((y) => (
                      <button key={y.year} type="button" className={chip(years.includes(y.year))} aria-pressed={years.includes(y.year)} onClick={() => toggleYear(y.year)}>
                        {y.year} <span className="opacity-70">({y.count})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {facets && facets.chapters.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Chapter {chapters.length > 0 && <button type="button" className="ml-2 normal-case tracking-normal text-indigo-600 underline dark:text-brand" onClick={() => { setChapters([]); setPage(1); }}>clear</button>}</p>
                  <div className="flex flex-wrap gap-2">
                    {facets.chapters.map((c) => (
                      <button key={c.chapter} type="button" className={chip(chapters.includes(c.chapter))} aria-pressed={chapters.includes(c.chapter)} onClick={() => toggleChapter(c.chapter)}>
                        {c.chapter} <span className="opacity-70">({c.count})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <p className="mb-4 text-sm font-bold text-slate-600 dark:text-slate-400">{loading ? 'Loading…' : `${total.toLocaleString('en-IN')} question${total === 1 ? '' : 's'}`}</p>

            {loading ? (
              <Loader2 className="mx-auto my-20 h-8 w-8 animate-spin text-indigo-600 dark:text-brand" />
            ) : (
              <ol className="space-y-4">
                {questions.map((q, index) => {
                  const solution = solutions[q.id];
                  return (
                    <li key={q.id} className="rounded-2xl border bg-white p-5 dark:border-white/10 dark:bg-surface">
                      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-black">
                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 dark:bg-brand/15 dark:text-brand">{pastPaperLabel({ exam: q.exam, year: q.year, session: q.session })}</span>
                        {q.chapter && <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600 dark:bg-white/10 dark:text-slate-300">{q.chapter}</span>}
                        <span className="text-slate-500 dark:text-slate-400">{questionTypeLabel(q.type)}</span>
                        <span className="ml-auto text-slate-400">Q{(page - 1) * pageSize + index + 1}</span>
                      </div>
                      <div className="text-slate-900 dark:text-slate-100"><MathRenderer content={q.content} /></div>
                      <QuestionFigures questionId={q.id} className="mt-3" />
                      {q.options.length > 0 && (
                        <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                          {q.options.map((option, i) => (
                            <li key={i} className="flex gap-2 rounded-xl border px-3 py-2 text-sm dark:border-white/10">
                              <span className="font-black text-slate-500">{String.fromCharCode(65 + i)}.</span>
                              <MathRenderer content={option} />
                            </li>
                          ))}
                        </ol>
                      )}
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        {q.hasSolution && (
                          <button type="button" onClick={() => showSolution(q.id)} className="rounded-xl border border-indigo-200 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-50 dark:border-brand/30 dark:text-brand dark:hover:bg-brand/10">
                            {solution && solution !== 'loading' ? 'Hide solution' : solution === 'loading' ? 'Loading…' : 'Show answer and solution'}
                          </button>
                        )}
                        <AskDoubtButton questionId={q.id} />
                      </div>
                      {solution && solution !== 'loading' && (
                        <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-slate-800 dark:bg-emerald-400/10 dark:text-slate-100">
                          {solution.correctAnswer && <p className="mb-2 font-bold">Answer: <MathRenderer content={solution.correctAnswer} /></p>}
                          {solution.explanation ? <MathRenderer content={solution.explanation} /> : <p className="text-slate-500">No worked solution is printed for this question.</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {pages > 1 && !loading && (
              <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4">
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-sm font-bold disabled:opacity-40 dark:border-white/10"><ChevronLeft className="h-4 w-4" />Previous</button>
                <span className="text-sm font-bold text-slate-600 dark:text-slate-400">Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-sm font-bold disabled:opacity-40 dark:border-white/10">Next<ChevronRight className="h-4 w-4" /></button>
              </nav>
            )}
          </>
        )}
      </div>

      {builderOpen && exam && (
        <TestBuilder exam={exam} years={years} chapters={chapters} available={total} onClose={() => setBuilderOpen(false)}
          onBuilt={(testId) => router.push(`/student/tests/${testId}/take`)} />
      )}
    </main>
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
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-surface">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="builder-title" className="font-display text-xl font-black text-slate-900 dark:text-white">Make my own test</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {exam} · {years.length ? [...years].sort().join(', ') : 'all years'} · {chapters.length ? chapters.join(', ') : 'all chapters'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>
        <label htmlFor="test-count" className="block text-sm font-bold text-slate-700 dark:text-slate-200">Number of questions</label>
        <input id="test-count" type="number" min={3} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))}
          className="mt-1 w-full rounded-xl border px-3 py-2 dark:border-white/10 dark:bg-background" />
        <label className="mt-4 flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={includeWritten} onChange={(e) => setIncludeWritten(e.target.checked)} className="mt-1 h-4 w-4" />
          <span><span className="font-bold">Include written answers.</span> They aren&apos;t marked: you compare your answer with the printed solution afterwards.</span>
        </label>
        <label htmlFor="test-duration" className="mt-4 block text-sm font-bold text-slate-700 dark:text-slate-200">Time limit in minutes <span className="font-normal text-slate-500">(leave empty to set it from the questions)</span></label>
        <input id="test-duration" type="number" min={5} max={240} value={duration} placeholder="Automatic" onChange={(e) => setDuration(e.target.value)}
          className="mt-1 w-full rounded-xl border px-3 py-2 dark:border-white/10 dark:bg-background" />
        <p className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><Timer className="h-4 w-4" />It runs like the real exam: one attempt, timed, on the exam screen.</p>
        <button type="button" onClick={build} disabled={building || count < 3}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-brand">
          {building ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardList className="h-4 w-4" />}Start the test
        </button>
      </div>
    </div>
  );
}
