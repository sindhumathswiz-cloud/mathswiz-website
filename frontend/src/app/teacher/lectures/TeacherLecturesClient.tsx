'use client';

import { useEffect, useMemo, useState } from 'react';
import { EyeOff, Loader2, Plus } from 'lucide-react';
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
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Recorded Lectures</h1>
          <p className="mt-1 max-w-2xl text-muted-ink">Choose the chapter each class covered. Students see the recordings chapter by chapter on their Recorded Lectures page; hidden ones stay out of it.</p>
        </div>
        <button type="button" onClick={() => setAdding(true)} disabled={!batchId} className="app-primary"><Plus className="h-4 w-4" aria-hidden />Add a recording</button>
      </header>

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="text-sm font-bold text-muted-ink">Batch
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="app-field mt-1 block min-w-48 font-bold">
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
          <input type="checkbox" checked={onlyUnfiled} onChange={(e) => setOnlyUnfiled(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" />
          Only recordings without a chapter {unfiled > 0 && <span className="rounded-full bg-amber-100 px-2 text-sm font-bold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">{unfiled}</span>}
        </label>
      </div>

      {classes === null ? (
        <div className="h-64 rounded-3xl border border-border-subtle bg-surface motion-safe:animate-pulse" aria-busy="true" aria-label="Loading lectures" />
      ) : rows.length === 0 ? (
        <p className="dashboard-empty">No past classes here yet. Classes from Teams appear after they take place, with their recordings.</p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border-subtle">
              <tr>{['Class', 'Recording', 'Chapter', 'Show to students'].map((h) => <th key={h} scope="col" className="px-4 py-3 text-sm font-bold text-muted-ink">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {rows.map((c) => (
                <tr key={c.id} className={c.recordingHidden ? 'opacity-60' : ''}>
                  <td className="px-4 py-3"><p className="font-bold text-foreground">{c.title}</p><p className="text-sm text-muted-ink">{day(c.startTime)}</p></td>
                  <td className="px-4 py-3">{c.recordingUrl ? <a href={c.recordingUrl} target="_blank" rel="noopener noreferrer" className="rounded-md font-bold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Open</a> : <span className="text-muted-ink">None yet</span>}</td>
                  <td className="px-4 py-3">
                    <select aria-label={`Chapter for ${c.title}`} value={c.chapter ?? ''} onChange={(e) => save(c.id, { chapter: e.target.value || null })}
                      className="app-field w-full max-w-[16rem]">
                      <option value="">Not sorted</option>
                      {(batch?.chapters ?? []).map((ch) => <option key={ch} value={ch}>{ch}</option>)}
                      {c.chapter && !(batch?.chapters ?? []).includes(c.chapter) && <option value={c.chapter}>{c.chapter}</option>}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {c.recordingUrl ? (
                      <label className="flex min-h-10 items-center gap-2">
                        <input type="checkbox" checked={!c.recordingHidden} onChange={(e) => save(c.id, { recordingHidden: !e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" />
                        {c.recordingHidden ? <span className="inline-flex items-center gap-1 text-sm text-muted-ink"><EyeOff className="h-4 w-4" aria-hidden />Hidden</span> : <span className="text-sm text-emerald-800 dark:text-emerald-300">Shown</span>}
                      </label>
                    ) : <span className="text-sm text-muted-ink">No recording</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && batch && <AddRecording batch={batch} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load(); }} />}
    </div>
  );
}

function AddRecording({ batch, onClose, onAdded }: { batch: Batch; onClose: () => void; onAdded: () => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [url, setUrl] = useState('');
  const [chapter, setChapter] = useState('');
  const [saving, setSaving] = useState(false);
  const input = 'app-field mt-1 w-full';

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
      <div className="w-full max-w-md rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
        <h2 id="add-rec-title" className="font-display text-xl font-semibold text-foreground">Add a recording to {batch.name}</h2>
        <p className="mt-1 text-sm text-muted-ink">For a recording that isn&apos;t on a Teams class, such as a revision video. Teams recordings appear here on their own.</p>
        <label className="mt-4 block text-sm font-bold text-foreground">Title<input value={title} onChange={(e) => setTitle(e.target.value)} className={input} placeholder="Integration by parts: worked examples" /></label>
        <label className="mt-3 block text-sm font-bold text-foreground">Date<input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className={input} /></label>
        <label className="mt-3 block text-sm font-bold text-foreground">Recording link<input value={url} onChange={(e) => setUrl(e.target.value)} className={input} placeholder="https://…" /></label>
        <label className="mt-3 block text-sm font-bold text-foreground">Chapter
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} className={input}>
            <option value="">Not sorted</option>
            {batch.chapters.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
          </select>
        </label>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="app-secondary">Cancel</button>
          <button type="button" onClick={add} disabled={saving} className="app-primary">{saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}Add</button>
        </div>
      </div>
    </div>
  );
}
