'use client';

import { useEffect, useState } from 'react';
import { Loader2, Percent, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { PAPER_EXAMS } from '@/lib/past-paper';
import { readJsonResponse } from '@/lib/http-json';

type Table = { id: string; exam: string; label: string; maxMarks: number; points: Array<{ marks: number; percentile: number }>; sourceName: string; sourceUrl: string | null; isActive: boolean; updatedAt: string };

/** "250, 99.9" per line -> points. Lines that aren't two numbers are reported, not silently dropped. */
function parseRows(text: string): { points: Array<{ marks: number; percentile: number }>; bad: number[] } {
  const points: Array<{ marks: number; percentile: number }> = [];
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const [m, p] = line.split(/[,\t;]|\s+/).filter(Boolean).map(Number);
    if (Number.isFinite(m) && Number.isFinite(p) && p >= 0 && p <= 100) points.push({ marks: m, percentile: p });
    else bad.push(i + 1);
  });
  return { points, bad };
}

export default function PercentileTablesClient() {
  const [tables, setTables] = useState<Table[] | null>(null);
  const [exam, setExam] = useState<string>('JEE Main');
  const [label, setLabel] = useState('');
  const [maxMarks, setMaxMarks] = useState('300');
  const [rows, setRows] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => fetch('/api/admin/percentile-tables').then((r) => r.json()).then((d) => setTables(d.tables ?? [])).catch(() => setTables([]));
  useEffect(() => { load(); }, []);

  const save = async () => {
    const { points, bad } = parseRows(rows);
    if (bad.length) { toast.error(`Line ${bad.join(', ')} isn't "marks, percentile".`); return; }
    setSaving(true);
    try {
      const response = await fetch('/api/admin/percentile-tables', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam, label, maxMarks: Number(maxMarks), points, sourceName, sourceUrl }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) { toast.error(body?.error || 'Could not save the table.'); return; }
      toast.success('Table saved. Results of tests for this exam now show the estimate.');
      setLabel(''); setRows(''); setSourceName(''); setSourceUrl('');
      load();
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (t: Table) => {
    const response = await fetch('/api/admin/percentile-tables', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.id, isActive: !t.isActive }) });
    if (!response.ok) { toast.error('Could not change it.'); return; }
    load();
  };

  const input = 'mt-1 w-full rounded-xl border px-3 py-2 text-sm dark:border-white/10 dark:bg-background border-border-subtle';

  return (
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-start gap-3">
          <Percent className="mt-1 h-9 w-9 shrink-0 text-indigo-600 dark:text-brand" />
          <div>
            <h1 className="font-display text-3xl font-semibold text-foreground">Percentile tables</h1>
            <p className="max-w-2xl text-slate-600 dark:text-slate-400">
              NTA publishes no marks-to-percentile table, so an all-India percentile can only be estimated. Enter a table from a source you trust;
              test results for that exam then show an estimate, always labelled as one and naming your source. Mathswiz&apos;s own percentile needs nothing here.
            </p>
            <p className="mt-2 max-w-2xl text-sm font-bold text-amber-700 dark:text-accent-warm">
              Tables stay on the site you enter them on; publishing to live doesn&apos;t carry them. Enter them on the live site, where students take their tests.
            </p>
          </div>
        </div>

        <section aria-labelledby="add-title" className="mb-10 rounded-2xl border bg-white p-6 dark:border-white/10 dark:bg-surface border-border-subtle">
          <h2 id="add-title" className="mb-4 font-display text-lg font-black text-slate-900 dark:text-white">Add a table</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Exam
              <select value={exam} onChange={(e) => setExam(e.target.value)} className={input}>
                {PAPER_EXAMS.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Full marks of the paper
              <input type="number" min={1} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} className={input} />
            </label>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200 sm:col-span-2">Name
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="JEE Main 2026 (January), estimate" className={input} />
            </label>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Source
              <input value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder="Who published these figures" className={input} />
            </label>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Source link <span className="font-normal text-slate-500">(optional)</span>
              <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" className={input} />
            </label>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200 sm:col-span-2">Rows: marks, percentile (one per line)
              <textarea rows={8} value={rows} onChange={(e) => setRows(e.target.value)} placeholder={'250, 99.9\n200, 99.5\n150, 98\n100, 92\n50, 70'} className={`${input} font-mono`} />
            </label>
          </div>
          <button type="button" onClick={save} disabled={saving} className="app-primary mt-5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Plus className="h-4 w-4" />}Save table
          </button>
        </section>

        <h2 className="mb-4 font-display text-lg font-black text-slate-900 dark:text-white">Tables</h2>
        {tables === null ? <Loader2 className="h-6 w-6 animate-spin text-indigo-600 motion-reduce:animate-none" /> : tables.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-white p-8 text-center text-slate-600 dark:border-white/10 dark:bg-surface dark:text-slate-400 border-border-subtle">No tables yet: results show only Mathswiz rank and percentile.</p>
        ) : (
          <ul className="space-y-3">
            {tables.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 dark:border-white/10 dark:bg-surface border-border-subtle">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{t.label} <span className="text-sm font-normal text-slate-500">{t.exam}, out of {t.maxMarks}, {t.points.length} rows</span></p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Source: {t.sourceUrl ? <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">{t.sourceName}</a> : t.sourceName}</p>
                </div>
                <button type="button" onClick={() => toggle(t)} className={`rounded-xl px-4 py-2 text-sm font-bold ${t.isActive ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}>
                  {t.isActive ? 'In use: turn off' : 'Off: turn on'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
