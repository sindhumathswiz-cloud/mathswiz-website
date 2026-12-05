'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Check, Clock3, Loader2, MessageCircle, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { readJsonResponse } from '@/lib/http-json';
import { absenceText, whatsappLink, whatsappNumber } from '@/lib/whatsapp';

type Batch = { id: string; name: string };
type ClassRow = { id: string; title: string; startTime: string; inPerson: boolean; marked: number };
type StudentSummary = { id: string; name: string; attended: number; marked: number };
type Person = { name: string; phone: string | null };
type RosterStudent = { id: string; name: string; phone: string | null; parents: Person[]; status: 'PRESENT' | 'ABSENT' | 'LATE' | null };

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const STATUS_STYLE = {
  PRESENT: 'border-emerald-500 bg-emerald-500 text-white',
  LATE: 'border-amber-500 bg-amber-500 text-white',
  ABSENT: 'border-rose-500 bg-rose-500 text-white',
} as const;

export default function AttendanceClient() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState('');
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [summary, setSummary] = useState<StudentSummary[]>([]);
  const [classId, setClassId] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterStudent[] | null>(null);
  const [classInfo, setClassInfo] = useState<{ title: string; startTime: string } | null>(null);
  const [institute, setInstitute] = useState("Sindhu's Mathswiz Classes");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetch('/api/teacher/attendance').then((r) => r.json()).then((d) => { setBatches(d.batches ?? []); setBatchId(d.batches?.[0]?.id ?? ''); });
  }, []);

  const loadBatch = useCallback(() => {
    if (!batchId) return;
    setClasses(null);
    fetch(`/api/teacher/attendance?batchId=${batchId}`).then((r) => r.json()).then((d) => { setClasses(d.classes ?? []); setSummary(d.students ?? []); });
  }, [batchId]);
  useEffect(() => { loadBatch(); setClassId(null); setRoster(null); }, [loadBatch]);

  const openClass = (id: string) => {
    setClassId(id); setRoster(null); setSaved(false);
    fetch(`/api/teacher/attendance?liveClassId=${id}`).then((r) => r.json()).then((d) => {
      setRoster(d.students ?? []); setClassInfo(d.liveClass ?? null); if (d.institute) setInstitute(d.institute);
    });
  };

  const setStatus = (studentId: string, status: RosterStudent['status']) => {
    setSaved(false);
    setRoster((r) => r?.map((s) => (s.id === studentId ? { ...s, status } : s)) ?? r);
  };
  const everyonePresent = () => { setSaved(false); setRoster((r) => r?.map((s) => ({ ...s, status: s.status ?? 'PRESENT' })) ?? r); };

  const save = async () => {
    if (!classId || !roster) return;
    setSaving(true);
    try {
      const marks = roster.filter((s) => s.status).map((s) => ({ studentId: s.id, status: s.status }));
      const response = await fetch('/api/teacher/attendance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ liveClassId: classId, marks }) });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) { toast.error(body?.error || 'Could not save attendance.'); return; }
      toast.success('Attendance saved.');
      setSaved(true);
      loadBatch();
    } finally {
      setSaving(false);
    }
  };

  const absent = (roster ?? []).filter((s) => s.status === 'ABSENT');

  return (
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CalendarCheck className="mt-1 h-9 w-9 shrink-0 text-indigo-600 dark:text-brand" />
            <div>
              <h1 className="font-display text-3xl font-black text-slate-900 dark:text-white">Attendance</h1>
              <p className="max-w-2xl text-slate-600 dark:text-slate-400">Mark who came to each class. Parents see it on their dashboard, and you can tell a parent on WhatsApp in one tap.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Batch{' '}
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="ml-2 rounded-xl border px-3 py-2 dark:border-white/10 dark:bg-surface">
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setAdding(true)} disabled={!batchId} className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:border-brand/30 dark:text-brand"><Plus className="h-4 w-4" />Class taught in person</button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section aria-label="Classes" className="rounded-2xl border bg-white dark:border-white/10 dark:bg-surface">
            <h2 className="border-b px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-500 dark:border-white/10">Classes</h2>
            {classes === null ? <Loader2 className="m-8 h-6 w-6 animate-spin text-indigo-600" /> : classes.length === 0 ? (
              <p className="p-6 text-sm text-slate-600 dark:text-slate-400">No classes yet. Teams classes appear here once synced; add a class taught in person with the button above.</p>
            ) : (
              <ul className="max-h-[32rem] divide-y overflow-y-auto dark:divide-white/5">
                {classes.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => openClass(c.id)} aria-current={classId === c.id}
                      className={`flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 ${classId === c.id ? 'bg-indigo-50 dark:bg-brand/10' : ''}`}>
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-slate-900 dark:text-white">{c.title}</span>
                        <span className="text-xs text-slate-500">{when(c.startTime)}{c.inPerson ? ' · in person' : ''}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-black ${c.marked ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-white/10'}`}>{c.marked ? `${c.marked} marked` : 'Not taken'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Roster" className="rounded-2xl border bg-white dark:border-white/10 dark:bg-surface">
            {!classId ? (
              <div className="p-6">
                <h2 className="mb-3 text-xs font-black uppercase tracking-widest text-slate-500">Attendance so far</h2>
                {summary.length === 0 ? <p className="text-sm text-slate-600 dark:text-slate-400">No students in this batch yet.</p> : (
                  <ul className="divide-y dark:divide-white/5">
                    {summary.map((s) => {
                      const pct = s.marked ? Math.round((100 * s.attended) / s.marked) : null;
                      return (
                        <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <span className="font-bold text-slate-900 dark:text-white">{s.name}</span>
                          <span className={`tabular-nums ${pct != null && pct < 75 ? 'font-black text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>{pct == null ? 'No classes marked' : `${pct}% (${s.attended} of ${s.marked})`}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="mt-4 text-xs text-slate-500">Choose a class on the left to take its attendance.</p>
              </div>
            ) : roster === null ? <Loader2 className="m-8 h-6 w-6 animate-spin text-indigo-600" /> : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 dark:border-white/10">
                  <div>
                    <h2 className="font-bold text-slate-900 dark:text-white">{classInfo?.title}</h2>
                    {classInfo && <p className="text-xs text-slate-500">{when(classInfo.startTime)}</p>}
                  </div>
                  <button type="button" onClick={everyonePresent} className="rounded-xl border px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200">Mark the rest present</button>
                </div>
                <ul className="divide-y dark:divide-white/5">
                  {roster.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5">
                      <span className="font-bold text-slate-900 dark:text-white">{s.name}</span>
                      <div role="radiogroup" aria-label={`${s.name}'s attendance`} className="flex gap-1.5">
                        {([['PRESENT', 'Present', Check], ['LATE', 'Late', Clock3], ['ABSENT', 'Absent', X]] as const).map(([value, label, Icon]) => (
                          <button key={value} type="button" role="radio" aria-checked={s.status === value} onClick={() => setStatus(s.id, value)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${s.status === value ? STATUS_STYLE[value] : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300'}`}>
                            <Icon className="h-3.5 w-3.5" />{label}
                          </button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 dark:border-white/10">
                  <span className="text-xs text-slate-500">{roster.filter((s) => s.status).length} of {roster.length} marked</span>
                  <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-brand">{saving && <Loader2 className="h-4 w-4 animate-spin" />}Save attendance</button>
                </div>
                {saved && absent.length > 0 && classInfo && (
                  <div className="border-t bg-amber-50/60 px-5 py-4 dark:border-white/10 dark:bg-accent-warm/5">
                    <p className="mb-2 text-xs font-black uppercase tracking-widest text-amber-700 dark:text-accent-warm">Tell parents on WhatsApp</p>
                    <ul className="space-y-2">
                      {absent.map((s) => {
                        const text = absenceText({ studentName: s.name, classTitle: classInfo.title, when: classInfo.startTime, institute });
                        const contacts: Person[] = [...s.parents, ...(s.parents.length ? [] : [{ name: s.name, phone: s.phone }])];
                        return (
                          <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-bold text-slate-900 dark:text-white">{s.name}:</span>
                            {contacts.map((p, i) => whatsappNumber(p.phone)
                              ? <a key={i} href={whatsappLink(text, p.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"><MessageCircle className="h-3.5 w-3.5" />{p.name}</a>
                              : <span key={i} className="text-xs text-slate-500">{p.name}: no mobile number</span>)}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
      {adding && <AddSession batchId={batchId} onClose={() => setAdding(false)} onAdded={(id) => { setAdding(false); loadBatch(); openClass(id); }} />}
    </main>
  );
}

function AddSession({ batchId, onClose, onAdded }: { batchId: string; onClose: () => void; onAdded: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('17:00');
  const [saving, setSaving] = useState(false);
  const input = 'mt-1 w-full rounded-xl border px-3 py-2 text-sm dark:border-white/10 dark:bg-background';
  const add = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/teacher/attendance', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ batchId, title, date, time }) });
      const body = await readJsonResponse<{ error?: string; liveClass?: { id: string } }>(response);
      if (!response.ok || !body?.liveClass) { toast.error(body?.error || 'Could not add the class.'); return; }
      onAdded(body.liveClass.id);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="add-session-title" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-surface">
        <h2 id="add-session-title" className="font-display text-xl font-black text-slate-900 dark:text-white">Class taught in person</h2>
        <label className="mt-4 block text-sm font-bold text-slate-700 dark:text-slate-200">What was taught<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Matrices: inverse" className={input} /></label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} /></label>
          <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Time<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={input} /></label>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10">Cancel</button>
          <button type="button" onClick={add} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-brand">{saving && <Loader2 className="h-4 w-4 animate-spin" />}Add and take attendance</button>
        </div>
      </div>
    </div>
  );
}
