'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const FIELD = 'min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-sm text-foreground transition-colors duration-[var(--dur-micro)] hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const ROW_BTN = 'inline-flex min-h-10 items-center rounded-xl border border-border-subtle bg-surface px-3 text-sm font-bold text-foreground transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const sentence = (value: string) => value ? value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ') : value;

export default function TeacherInterventionsClient() {
  const [batches, setBatches] = useState<any[]>([]); const [batchId, setBatchId] = useState(''); const [data, setData] = useState<any>({ interventions: [], suggestions: [] }); const [loading, setLoading] = useState(false);
  useEffect(() => { fetch('/api/teacher/batches').then(r => r.json()).then(rows => { const list = Array.isArray(rows) ? rows : []; setBatches(list); if (list[0]) setBatchId(list[0].id); }); }, []);
  const load = async () => { if (!batchId) return; setLoading(true); const response = await fetch(`/api/teacher/interventions?batchId=${encodeURIComponent(batchId)}`); setData(response.ok ? await response.json() : { interventions: [], suggestions: [] }); setLoading(false); };
  useEffect(() => { void load(); }, [batchId]);
  const assign = async (event: React.FormEvent<HTMLFormElement>, suggestion: any) => { event.preventDefault(); const form = new FormData(event.currentTarget); const response = await fetch('/api/teacher/interventions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ studentId: suggestion.userId, batchId, topic: suggestion.topic, title: form.get('title'), description: form.get('description'), type: form.get('type'), dueDate: form.get('dueDate') || null }) }); response.ok ? toast.success('Intervention assigned') : toast.error((await response.json()).error || 'Unable to assign'); if (response.ok) await load(); };
  const update = async (id: string, status: string) => { const outcomeNotes = status === 'COMPLETED' ? window.prompt('Outcome notes') || '' : ''; const response = await fetch(`/api/teacher/interventions/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status, outcomeNotes }) }); response.ok ? toast.success('Intervention updated') : toast.error('Unable to update'); if (response.ok) await load(); };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <Link href="/teacher/dashboard" className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <ArrowLeft className="h-4 w-4" aria-hidden />Teacher dashboard
      </Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Learning interventions</h1>
          <p className="mt-1 text-muted-ink">Turn weak mastery signals into tracked support.</p>
        </div>
        <label className="text-sm font-bold text-muted-ink">
          Batch
          <select value={batchId} onChange={e => setBatchId(e.target.value)} className="app-field mt-1 min-w-64 font-bold">
            <option value="">Select batch</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </header>

      {loading ? (
        <div className="grid gap-8 lg:grid-cols-2" aria-busy="true" aria-label="Loading interventions">
          {[0, 1].map(i => <div key={i} className={`${PANEL} h-64 motion-safe:animate-pulse`} />)}
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="suggested-support">
            <h2 id="suggested-support" className="mb-4 font-display text-xl font-semibold text-foreground">Suggested support</h2>
            {data.suggestions.length === 0 ? (
              <div className="dashboard-empty font-bold">No topics below 40% mastery.</div>
            ) : (
              <div className={`${PANEL} divide-y divide-border-subtle`}>
                {data.suggestions.map((s: any) => (
                  <form key={s.id} onSubmit={e => assign(e, s)} className="space-y-2 p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-bold text-foreground">{s.student.firstName} {s.student.lastName}</h3>
                      <p className="text-sm font-bold text-rose-700 dark:text-rose-300">Current mastery: {s.masteryScore}%</p>
                    </div>
                    <p className="text-sm text-muted-ink">{s.topic}</p>
                    <input name="title" required aria-label="Title" defaultValue={`Support plan: ${s.topic}`} className={`${FIELD} w-full`} />
                    <textarea name="description" required aria-label="Description" defaultValue={`Complete targeted revision and practice for ${s.topic}.`} className={`${FIELD} w-full py-2`} />
                    <div className="flex flex-wrap gap-2">
                      <select name="type" aria-label="Type" className={FIELD}>
                        <option value="PRACTICE">Practice</option>
                        <option value="HOMEWORK">Homework</option>
                        <option value="LIVE_SUPPORT">Live support</option>
                        <option value="MATERIAL">Material</option>
                      </select>
                      <input name="dueDate" type="date" aria-label="Due date" className={FIELD} />
                      <button type="submit" className={`${ROW_BTN} ml-auto`}>Assign</button>
                    </div>
                    <p className="text-sm text-muted-ink">Practice/Homework auto-generates a question set at {s.masteryScore < 25 ? 'Easy' : s.masteryScore < 55 ? 'Easy+Medium' : 'Medium+Hard'} difficulty for {s.topic}.</p>
                  </form>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="active-interventions">
            <h2 id="active-interventions" className="mb-4 font-display text-xl font-semibold text-foreground">Active and completed</h2>
            {data.interventions.length === 0 ? (
              <div className="dashboard-empty font-bold">No interventions assigned.</div>
            ) : (
              <ul className={`${PANEL} divide-y divide-border-subtle`}>
                {data.interventions.map((item: any) => (
                  <li key={item.id} className="p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-bold text-foreground">{item.student.firstName}</h3>
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-sm font-bold text-foreground">{sentence(item.status)}</span>
                    </div>
                    <p className="text-sm text-muted-ink">{item.topic}</p>
                    <p className="my-2 text-sm text-foreground">{item.description}</p>
                    {item.testAssignment?.test && <p className="mb-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">✓ Practice set generated ({item.testAssignment.test.title})</p>}
                    <div className="flex gap-2">
                      {item.status === 'ASSIGNED' && <button type="button" onClick={() => update(item.id, 'IN_PROGRESS')} className={ROW_BTN}>Start</button>}
                      {item.status !== 'COMPLETED' && item.status !== 'CANCELLED' && <button type="button" onClick={() => update(item.id, 'COMPLETED')} className={`${ROW_BTN} text-emerald-800 dark:text-emerald-300`}>Complete</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
