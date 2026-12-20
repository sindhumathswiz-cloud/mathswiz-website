'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Clock3, Loader2, MessageCircle, Plus, X } from 'lucide-react';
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
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Attendance</h1>
          <p className="mt-1 max-w-2xl text-muted-ink">Mark who came to each class. Parents see it on their dashboard, and you can tell a parent on WhatsApp in one tap.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-bold text-muted-ink">Batch
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="app-field mt-1 block min-w-48 font-bold">
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setAdding(true)} disabled={!batchId} className="app-secondary"><Plus className="h-4 w-4" aria-hidden />Class taught in person</button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section aria-labelledby="att-classes" className={PANEL}>
          <h2 id="att-classes" className="border-b border-border-subtle px-5 py-3 font-display text-xl font-semibold text-foreground">Classes</h2>
          {classes === null ? (
            <div className="space-y-2 p-5" aria-busy="true" aria-label="Loading classes">{[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-xl bg-surface-muted motion-safe:animate-pulse" />)}</div>
          ) : classes.length === 0 ? (
            <p className="p-6 text-sm text-muted-ink">No classes yet. Teams classes appear here once synced; add a class taught in person with the button above.</p>
          ) : (
            <ul className="max-h-[32rem] space-y-1 overflow-y-auto p-2">
              {classes.map((c) => {
                const current = classId === c.id;
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => openClass(c.id)} aria-current={current}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${current ? 'bg-foreground text-background' : 'text-foreground hover:bg-surface-muted active:bg-border-subtle'}`}>
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{c.title}</span>
                        <span className={`text-sm ${current ? 'opacity-80' : 'text-muted-ink'}`}>{when(c.startTime)}{c.inPerson ? ', in person' : ''}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${c.marked ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-300' : current ? 'bg-background/15' : 'bg-surface-muted text-muted-ink'}`}>{c.marked ? `${c.marked} marked` : 'Not taken'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Roster" className={PANEL}>
          {!classId ? (
            <div className="p-5">
              <h2 className="mb-3 font-display text-xl font-semibold text-foreground">Attendance so far</h2>
              {summary.length === 0 ? <p className="text-sm text-muted-ink">No students in this batch yet.</p> : (
                <ul className="divide-y divide-border-subtle">
                  {summary.map((s) => {
                    const pct = s.marked ? Math.round((100 * s.attended) / s.marked) : null;
                    return (
                      <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="font-bold text-foreground">{s.name}</span>
                        <span className={`tabular-nums ${pct != null && pct < 75 ? 'font-bold text-rose-700 dark:text-rose-300' : 'text-muted-ink'}`}>{pct == null ? 'No classes marked' : `${pct}% (${s.attended} of ${s.marked})`}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-sm text-muted-ink">Choose a class to take its attendance.</p>
            </div>
          ) : roster === null ? (
            <div className="space-y-2 p-5" aria-busy="true" aria-label="Loading roster">{[0, 1, 2, 3].map((i) => <div key={i} className="h-10 rounded-xl bg-surface-muted motion-safe:animate-pulse" />)}</div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-foreground">{classInfo?.title}</h2>
                  {classInfo && <p className="text-sm text-muted-ink">{when(classInfo.startTime)}</p>}
                </div>
                <button type="button" onClick={everyonePresent} className="app-secondary">Mark the rest present</button>
              </div>
              <ul className="divide-y divide-border-subtle">
                {roster.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5">
                    <span className="font-bold text-foreground">{s.name}</span>
                    <div role="radiogroup" aria-label={`${s.name}'s attendance`} className="flex gap-1.5">
                      {([['PRESENT', 'Present', Check], ['LATE', 'Late', Clock3], ['ABSENT', 'Absent', X]] as const).map(([value, label, Icon]) => (
                        <button key={value} type="button" role="radio" aria-checked={s.status === value} onClick={() => setStatus(s.id, value)}
                          className={`inline-flex min-h-10 items-center gap-1 rounded-xl border px-3 text-sm font-bold transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${s.status === value ? STATUS_STYLE[value] : 'border-border-subtle text-muted-ink hover:bg-surface-muted active:bg-border-subtle'}`}>
                          <Icon className="h-4 w-4" aria-hidden />{label}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-5 py-3">
                <span className="text-sm text-muted-ink">{roster.filter((s) => s.status).length} of {roster.length} marked</span>
                <button type="button" onClick={save} disabled={saving} className="app-primary">{saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}Save attendance</button>
              </div>
              {saved && absent.length > 0 && classInfo && (
                <div className="border-t border-border-subtle bg-amber-50 px-5 py-4 dark:bg-amber-400/5">
                  <h3 className="mb-2 text-sm font-bold text-amber-900 dark:text-amber-200">Tell parents on WhatsApp</h3>
                  <ul className="space-y-2">
                    {absent.map((s) => {
                      const text = absenceText({ studentName: s.name, classTitle: classInfo.title, when: classInfo.startTime, institute });
                      const contacts: Person[] = [...s.parents, ...(s.parents.length ? [] : [{ name: s.name, phone: s.phone }])];
                      return (
                        <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-bold text-foreground">{s.name}:</span>
                          {contacts.map((p, i) => whatsappNumber(p.phone)
                            ? <a key={i} href={whatsappLink(text, p.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-surface px-3 text-sm font-bold text-emerald-800 transition-colors duration-[var(--dur-micro)] hover:bg-emerald-50 active:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:text-emerald-300 dark:hover:bg-emerald-400/10"><MessageCircle className="h-4 w-4" aria-hidden />{p.name}</a>
                            : <span key={i} className="text-sm text-muted-ink">{p.name}: no mobile number</span>)}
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
      {adding && <AddSession batchId={batchId} onClose={() => setAdding(false)} onAdded={(id) => { setAdding(false); loadBatch(); openClass(id); }} />}
    </div>
  );
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';

function AddSession({ batchId, onClose, onAdded }: { batchId: string; onClose: () => void; onAdded: (id: string) => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('17:00');
  const [saving, setSaving] = useState(false);
  const input = 'app-field mt-1 w-full';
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
      <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
        <h2 id="add-session-title" className="font-display text-xl font-semibold text-foreground">Class taught in person</h2>
        <label className="mt-4 block text-sm font-bold text-foreground">What was taught<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Matrices: inverse" className={input} /></label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-sm font-bold text-foreground">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} /></label>
          <label className="text-sm font-bold text-foreground">Time<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={input} /></label>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="app-secondary">Cancel</button>
          <button type="button" onClick={add} disabled={saving} className="app-primary">{saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />}Add and take attendance</button>
        </div>
      </div>
    </div>
  );
}
