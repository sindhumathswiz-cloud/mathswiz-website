'use client';

import { useEffect, useState } from 'react';
import { Filter } from 'lucide-react';

type Stage = { stage: string; count: number; percentOfTop: number };

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const COLORS = ['var(--brand)', '#6366f1', '#10b981'];

// Gap 7: lead -> enrolled -> paid stage counts.
export default function AdminConversionFunnel() {
  const [funnel, setFunnel] = useState<Stage[] | null>(null);
  const [convertedLeads, setConvertedLeads] = useState(0);

  useEffect(() => {
    fetch('/api/admin/reports/conversion-funnel')
      .then((r) => r.json())
      .then((d) => {
        setFunnel(d.funnel || []);
        setConvertedLeads(d.convertedLeads || 0);
      })
      .catch(() => setFunnel([]));
  }, []);

  return (
    <section aria-labelledby="conversion-funnel-title" className={`${PANEL} p-6`}>
      <h2 id="conversion-funnel-title" className="mb-1 flex items-center gap-2 font-display text-xl font-semibold text-foreground">
        <Filter className="h-5 w-5 text-muted-ink" aria-hidden /> Lead &rarr; enrolled &rarr; paid
      </h2>
      <p className="mb-4 text-sm text-muted-ink">
        Stage counts (leads and students aren&apos;t linked one-to-one, so these are totals at each stage, not a tracked
        path). {convertedLeads} lead{convertedLeads === 1 ? '' : 's'} marked converted.
      </p>
      {funnel === null ? (
        <p className="text-sm text-muted-ink">Loading&hellip;</p>
      ) : (
        <div className="space-y-3">
          {funnel.map((s, i) => (
            <div key={s.stage}>
              <div className="mb-1 flex justify-between text-sm font-bold text-foreground">
                <span>{s.stage}</span>
                <span className="tabular-nums">{s.count.toLocaleString('en-IN')} · {s.percentOfTop}%</span>
              </div>
              <div className="h-6 overflow-hidden rounded-lg bg-surface-muted">
                <div className="h-full rounded-lg" style={{ width: `${Math.max(s.percentOfTop, 2)}%`, background: COLORS[i % COLORS.length] }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
