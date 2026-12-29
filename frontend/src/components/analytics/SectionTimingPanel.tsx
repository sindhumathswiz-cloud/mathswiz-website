'use client';

import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from 'recharts';
import { Timer } from 'lucide-react';

type Section = {
  sectionId: string;
  title: string;
  studentSeconds: number;
  topperSeconds: number | null;
  avgSeconds: number | null;
};

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? `${m}m ${r}s` : `${r}s`;
};

// Gap 2: per-section time, you vs the test topper vs the class average.
export default function SectionTimingPanel({ attemptId }: { attemptId: string }) {
  const [sections, setSections] = useState<Section[] | null>(null);
  const [isTopper, setIsTopper] = useState(false);

  useEffect(() => {
    fetch(`/api/student/performance/${attemptId}/section-timing`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setSections(d.sections);
          setIsTopper(Boolean(d.isTopper));
        } else setSections([]);
      })
      .catch(() => setSections([]));
  }, [attemptId]);

  // Nothing to compare (practice attempt, single/no section, or still loading).
  if (!sections || sections.length === 0) return null;

  const data = sections.map((s) => ({
    name: s.title,
    You: s.studentSeconds,
    Topper: s.topperSeconds ?? 0,
    Average: s.avgSeconds ?? 0,
  }));

  return (
    <section
      aria-labelledby="section-timing-title"
      className="rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8"
    >
      <h2 id="section-timing-title" className="flex items-center gap-2 font-display text-xl font-semibold text-foreground">
        <Timer className="h-5 w-5 text-muted-ink" aria-hidden /> Time per section: you vs the topper
      </h2>
      <p className="mt-1 text-sm text-muted-ink">
        {isTopper
          ? 'You were the top scorer on this test, so the topper bars are your own.'
          : 'Seconds spent in each section, next to the test topper and the class average.'}
      </p>
      <div className="mt-5 h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
            <XAxis dataKey="name" tick={{ fill: 'var(--muted-ink)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis unit="s" tick={{ fill: 'var(--muted-ink)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(v) => fmt(Number(v))}
              contentStyle={{ borderRadius: '12px', border: '1px solid var(--border-subtle)', background: 'var(--surface)', color: 'var(--foreground)' }}
            />
            <Legend />
            <Bar dataKey="You" fill="var(--brand)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Topper" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Average" fill="#94a3b8" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
