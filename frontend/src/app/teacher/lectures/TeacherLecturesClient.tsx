'use client';

import { useEffect, useMemo, useState } from 'react';
import { EyeOff, Loader2, PlaySquare, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { readJsonResponse } from '@/lib/http-json';

type Batch = { id: string; name: string; chapters: string[] };
type ClassRow = { id: string; batchId: string; title: string; startTime: string; recordingUrl: string | null; chapter: string | null; recordingHidden: boolean };

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function TeacherLecturesClient() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [batchId, setBatchId] = useState<string>('');
  const [onlyUnfiled, setOnlyUnfiled] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = () => fetch('/api/teacher/lectures').then((r) => r.json()).then((d) => {
    setBatches(d.batches ?? []);
    setClasses(d.classes ?? []);
    setBatchId((current) => current || d.batches?.[0]?.id || '');
  }).catch(() => setClasses([]));
  useEffect(() => { load(); }, []);

  const batch = batches.find((b) => b.id === batchId);
  const rows = useMemo(() => (classes ?? []).filter((c) => c.batchId === batchId && (!onlyUnfiled || (c.recordingUrl && !c.chapter))), [classes, batchId, onlyUnfiled]);
  const unfiled = (classes ?? []).filter((c) => c.batchId === batchId && c.recordingUrl && !c.chapter && !c.recordingHidden).length;

  const save = async (id: string, patch: Partial<ClassRow>) => {
    const previous = classes;
    setClasses((cs) => cs?.map((c) => (c.id === id ? { ...c, ...patch } : c)) ?? cs);
    const response = await fetch('/api/teacher/lectures', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...patch }) });
    if (!response.ok) {
      const body = await readJsonResponse<{ error?: string }>(response);
      toast.error(body?.error || 'Could not save that.');
      setClasses(previous);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <PlaySquare className="mt-1 h-9 w-9 shrink-0 text-indigo-600 dark:text-brand" />
            <div>
              <h1 className="font-display text-3xl font-black text-slate-900 dark:text-white">Recorded Lectures</h1>
              <p className="max-w-2xl text-slate-600 dark:text-slate-400">Choose the chapter each class covered. Students see the recordings chapter by chapter on their Recorded Lectures page; hidden ones stay out of it.</p>
            </div>
          </div>
          <button type="button" onClick={() => setAdding(true)} disabled={!batchId} className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-brand"><Plus className="h-4 w-4" />Add a recording</button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-4">
          <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Batch{' '}
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="ml-2 rounded-xl border px-3 py-2 dark:border-white/10 dark:bg-surface">
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={onlyUnfiled} onChange={(e) => setOnlyUnfiled(e.target.checked)} className="h-4 w-4" />
            Only recordings without a chapter {unfiled > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs font-black text-amber-800 dark:bg-accent-warm/20 dark:text-accent-warm">{unfiled}</span>}
          </label>
        </div>

        {classes === null ? <Loader2 className="mx-auto my-16 h-8 w-8 animate-spin text-indigo-600" /> : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-white p-10 text-center text-slate-600 dark:border-white/10 dark:bg-surface dark:text-slate-400">No past classes here yet. Classes from Teams appear after they take place, with their recordings.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border bg-white dark:border-white/10 dark:bg-surface">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b text-xs uppercase tracking-widest text-slate-500 dark:border-white/10">
                <tr><th className="px-4 py-3">Class</th><th className="px-4 py-3">Recording</th><th className="px-4 py-3">Chapter</th><th className="px-4 py-3">Show to students</th></tr>
              </thead>
              <tbody className="divide-y dark:divide-white/5">
                {rows.map((c) => (
                  <tr key={c.id} className={c.recordingHidden ? 'opacity-60' : ''}>
                    <td className="px-4 py-3"><p className="font-bold text-slate-900 dark:text-white">{c.title}</p><p className="text-xs text-slate-500">{day(c.startTime)}</p></td>
                    <td className="px-4 py-3">{c.recordingUrl ? <a href={c.recordingUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-indigo-700 underline dark:text-brand">Open</a> : <span className="text-slate-400">None yet</span>}</td>
                    <td className="px-4 py-3">
                      <select aria-label={`Chapter for ${c.title}`} value={c.chapter ?? ''} onChange={(e) => save(c.id, { chapter: e.target.value || null })}
                        className="w-full max-w-[16rem] rounded-xl border px-2 py-1.5 dark:border-white/10 dark:bg-background">
                        <option value="">Not sorted</option>
                        {(batch?.chapters ?? []).map((ch) => <option key={ch} value={ch}>{ch}</option>)}
                        {c.chapter && !(batch?.chapters ?? []).includes(c.chapter) && <option value={c.chapter}>{c.chapter}</option>}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      {c.recordingUrl ? (
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={!c.recordingHidden} onChange={(e) => save(c.id, { recordingHidden: !e.target.checked })} className="h-4 w-4" />
                          {c.recordingHidden ? <span className="inline-flex items-center gap-1 text-xs text-slate-500"><EyeOff className="h-3.5 w-3.5" />Hidden</span> : <span className="text-xs text-emerald-700 dark:text-emerald-300">Shown</span>}
                        </label>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {adding && batch && <AddRecording batch={batch} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load(); }} />}
    </main>
  );
}

function AddRecording({ batch, onClose, onAdded }: { batch: Batch; onClose: () => void; onAdded: () => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [url, setUrl] = useState('');
  const [chapter, setChapter] = useState('');
  const [saving, setSaving] = useState(false);
  const input = 'mt-1 w-full rounded-xl border px-3 py-2 text-sm dark:border-white/10 dark:bg-background';

  const add = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/teacher/lectures', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ batchId: batch.id, title, date, recordingUrl: url, chapter }) });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) { toast.error(body?.error || 'Could not add it.'); return; }
      toast.success('Recording added.');
      onAdded();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="add-rec-title" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-surface">
        <h2 id="add-rec-title" className="font-display text-xl font-black text-slate-900 dark:text-white">Add a recording to {batch.name}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">For a recording that isn&apos;t on a Teams class, such as a revision video. Teams recordings appear here on their own.</p>
        <label className="mt-4 block text-sm font-bold text-slate-700 dark:text-slate-200">Title<input value={title} onChange={(e) => setTitle(e.target.value)} className={input} placeholder="Integration by parts: worked examples" /></label>
        <label className="mt-3 block text-sm font-bold text-slate-700 dark:text-slate-200">Date<input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className={input} /></label>
        <label className="mt-3 block text-sm font-bold text-slate-700 dark:text-slate-200">Recording link<input value={url} onChange={(e) => setUrl(e.target.value)} className={input} placeholder="https://…" /></label>
        <label className="mt-3 block text-sm font-bold text-slate-700 dark:text-slate-200">Chapter
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} className={input}>
            <option value="">Not sorted</option>
            {batch.chapters.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
          </select>
        </label>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10">Cancel</button>
          <button type="button" onClick={add} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-brand">{saving && <Loader2 className="h-4 w-4 animate-spin" />}Add</button>
        </div>
      </div>
    </div>
  );
}
