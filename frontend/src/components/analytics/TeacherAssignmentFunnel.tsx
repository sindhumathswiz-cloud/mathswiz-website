'use client';

import { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';

type Funnel = {
  assignmentId: string;
  testTitle: string;
  kind: string;
  deadline: string | null;
  assigned: number;
  started: number;
  submitted: number;
  graded: number | null;
  completionPercent: number;
};

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';

// Gap 4: assignment completion funnel across the teacher's batches.
export default function TeacherAssignmentFunnel() {
  const [funnels, setFunnels] = useState<Funnel[] | null>(null);

  useEffect(() => {
    fetch('/api/teacher/assignments/funnel')
      .then((r) => r.json())
      .then((d) => setFunnels(d.funnels || []))
      .catch(() => setFunnels([]));
  }, []);

  return (
    <section aria-labelledby="assignment-funnel-title" className={`${PANEL} p-6`}>
      <h2 id="assignment-funnel-title" className="mb-1 flex items-center gap-2 font-display text-xl font-semibold text-foreground">
        <ClipboardList className="h-5 w-5 text-muted-ink" aria-hidden /> Assignment completion
      </h2>
      <p className="mb-4 text-sm text-muted-ink">
        How far each of your latest assignments got: assigned &rarr; started &rarr; submitted (graded, for homework). Across all your batches.
      </p>
      {funnels === null ? (
        <p className="text-sm text-muted-ink">Loading&hellip;</p>
      ) : funnels.length === 0 ? (
        <p className="text-sm text-muted-ink">No assignments yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-muted-ink">
                <th className="py-2 pr-3 font-bold">Assignment</th>
                <th className="py-2 text-right font-bold">Assigned</th>
                <th className="py-2 text-right font-bold">Started</th>
                <th className="py-2 text-right font-bold">Submitted</th>
                <th className="py-2 text-right font-bold">Graded</th>
                <th className="py-2 pl-4 font-bold">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-foreground">
              {funnels.map((f) => (
                <tr key={f.assignmentId}>
                  <td className="py-2 pr-3">
                    <span className="font-bold">{f.testTitle}</span>{' '}
                    <span className="text-xs text-muted-ink">{f.kind === 'HOMEWORK' ? 'Homework' : 'Test'}</span>
                  </td>
                  <td className="py-2 text-right">{f.assigned}</td>
                  <td className="py-2 text-right">{f.started}</td>
                  <td className="py-2 text-right">{f.submitted}</td>
                  <td className="py-2 text-right">{f.graded ?? '—'}</td>
                  <td className="py-2 pl-4">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-surface-muted">
                        <div className="h-full bg-brand" style={{ width: `${f.completionPercent}%` }} />
                      </div>
                      <span className="text-xs font-bold">{f.completionPercent}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
