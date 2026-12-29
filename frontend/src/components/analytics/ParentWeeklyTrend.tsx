'use client';

import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';

// Gap 3: 6-week study-time + average-score trend for a child (the parent card
// otherwise shows only this week and a per-attempt line).
export default function ParentWeeklyTrend({
  scoreTrend,
  timeTrend,
}: {
  scoreTrend?: { week: string; score: number }[];
  timeTrend?: { week: string; minutes: number }[];
}) {
  const hasScore = !!scoreTrend && scoreTrend.length > 0;
  const hasTime = !!timeTrend && timeTrend.length > 0;
  if (!hasScore && !hasTime) return null;

  const tooltip = { borderRadius: '12px', border: '1px solid var(--border-subtle)', background: 'var(--surface)', color: 'var(--foreground)' };

  return (
    <section>
      <h3 className="mb-3 text-sm font-bold text-muted-ink">Last 6 weeks</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {hasTime && (
          <div>
            <p className="mb-1 text-xs font-bold text-muted-ink">Study time (minutes / week)</p>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="week" tick={{ fill: 'var(--muted-ink)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip contentStyle={tooltip} />
                  <Bar dataKey="minutes" name="Minutes" fill="var(--brand)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
        {hasScore && (
          <div>
            <p className="mb-1 text-xs font-bold text-muted-ink">Average score (% / week)</p>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="week" tick={{ fill: 'var(--muted-ink)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip contentStyle={tooltip} />
                  <Line type="monotone" dataKey="score" name="Score %" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
