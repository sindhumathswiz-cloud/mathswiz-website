'use client';

import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { Activity } from 'lucide-react';

type Data = {
  dailyActive: { date: string; label: string; count: number }[];
  rollup: { dau: number; wau: number; mau: number };
  monthlyRevenue: { month: string; label: string; total: number }[];
};

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const tooltip = { borderRadius: '12px', border: '1px solid var(--border-subtle)', background: 'var(--surface)', color: 'var(--foreground)' };

// Gap 6: admin engagement (daily-active + DAU/WAU/MAU) and monthly revenue.
export default function AdminEngagementTrends() {
  const [d, setD] = useState<Data | null>(null);

  useEffect(() => {
    fetch('/api/admin/reports/engagement-trends')
      .then((r) => r.json())
      .then(setD)
      .catch(() => {});
  }, []);

  if (!d) return <section className={`${PANEL} h-64 p-6`} aria-busy="true" aria-label="Loading engagement trends" />;

  return (
    <section aria-labelledby="engagement-trends-title" className={`${PANEL} p-6`}>
      <h2 id="engagement-trends-title" className="mb-1 flex items-center gap-2 font-display text-xl font-semibold text-foreground">
        <Activity className="h-5 w-5 text-muted-ink" aria-hidden /> Engagement &amp; revenue over time
      </h2>
      <p className="mb-4 text-sm text-muted-ink">Active = a student who started a test or practice session that day.</p>

      <dl className="mb-6 grid grid-cols-3 divide-x divide-border-subtle rounded-2xl border border-border-subtle">
        {([['Active today', d.rollup.dau], ['Active this week', d.rollup.wau], ['Active this month', d.rollup.mau]] as const).map(([label, value]) => (
          <div key={label} className="px-4 py-3">
            <dt className="text-sm font-bold text-muted-ink">{label}</dt>
            <dd className="mt-1 text-2xl font-black text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold text-muted-ink">Daily active students (30 days)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.dailyActive}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted-ink)', fontSize: 10 }} interval={6} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--muted-ink)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltip} />
                <Bar dataKey="count" name="Active students" fill="var(--brand)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold text-muted-ink">Revenue by month (₹, last 6 months)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted-ink)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted-ink)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} contentStyle={tooltip} />
                <Bar dataKey="total" name="Revenue" fill="#10b981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
