'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { masterySummary, type MasteryTopic } from '@/lib/mastery-view';

type Batch = { id: string; name: string };
type Student = { id: string; firstName: string; lastName: string | null };
type Progress = MasteryTopic & { userId: string };

export default function TeacherMasteryClient() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => { fetch('/api/teacher/batches').then((response) => response.json()).then((rows) => { const list = Array.isArray(rows) ? rows : []; setBatches(list); if (list[0]) setBatchId(list[0].id); }); }, []);
  useEffect(() => { if (!batchId) return; setLoading(true); fetch(`/api/teacher/mastery?batchId=${encodeURIComponent(batchId)}`).then((response) => response.json()).then((data) => { setStudents(data.students || []); setProgress(data.progress || []); }).finally(() => setLoading(false)); }, [batchId]);
  const rows = useMemo(() => students.map((student) => { const topics = progress.filter((item) => item.userId === student.id); return { student, topics, summary: masterySummary(topics) }; }), [students, progress]);
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <Link href="/teacher/dashboard" className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><ArrowLeft className="h-4 w-4" aria-hidden />Teacher dashboard</Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Student mastery</h1>
          <p className="mt-1 text-muted-ink">Identify weak topics and students who need support.</p>
        </div>
        <label className="text-sm font-bold text-muted-ink">Batch
          <select value={batchId} onChange={(event) => setBatchId(event.target.value)} className="app-field mt-1 block min-w-64 font-bold">
            <option value="">Select a batch</option>
            {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
          </select>
        </label>
      </header>
      {!batchId ? (
        <div className="dashboard-empty font-bold">Create or select a batch to view mastery.</div>
      ) : loading ? (
        <div className="h-72 rounded-3xl border border-border-subtle bg-surface motion-safe:animate-pulse" aria-busy="true" aria-label="Loading mastery" />
      ) : rows.length === 0 ? (
        <div className="dashboard-empty font-bold">No approved students or mastery activity in this batch yet.</div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-border-subtle">
                <tr>{['Student', 'Average', 'Needs support', 'Developing', 'Secure', 'Priority topics'].map((h) => <th key={h} scope="col" className="px-4 py-3 text-sm font-bold text-muted-ink">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map(({ student, summary }) => (
                  <tr key={student.id}>
                    <th scope="row" className="px-4 py-3 font-bold text-foreground">{student.firstName} {student.lastName}</th>
                    <td className="px-4 py-3 font-bold tabular-nums text-foreground">{summary.average}%</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-rose-700 dark:text-rose-300">{summary.needsSupport.length}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-amber-800 dark:text-amber-300">{summary.developing.length}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-emerald-800 dark:text-emerald-300">{summary.secure.length}</td>
                    <td className="px-4 py-3 text-sm text-muted-ink">{summary.needsSupport.slice(0, 3).map((item) => item.topic).join(', ') || 'No urgent gaps'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
