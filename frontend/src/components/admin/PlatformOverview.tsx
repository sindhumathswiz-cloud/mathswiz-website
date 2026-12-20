'use client';

import React from 'react';
import { TrendingUp, AlertCircle, ArrowRight } from 'lucide-react';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';

interface PlatformOverviewProps {
    totalPending: number;
    doubtsCount?: number;
    engagementData?: Array<{ week: string; score: number }>;
    onActionNow: () => void;
}

// The chart reads the theme's role tokens, so it follows light and dark mode with the rest of the app.
const AXIS_TICK = { fill: 'var(--muted-ink)', fontSize: 13 };
const TOOLTIP_STYLE = {
    borderRadius: '0.875rem',
    border: '1px solid var(--border-subtle)',
    background: 'var(--surface)',
    color: 'var(--foreground)',
    boxShadow: 'var(--shadow-card)',
};

export function PlatformOverview({ totalPending, doubtsCount = 0, engagementData = [], onActionNow }: PlatformOverviewProps) {
    const waiting = totalPending + doubtsCount;
    return (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
            <section className="today-panel" aria-labelledby="overview-engagement">
                <h3 id="overview-engagement" className="today-title flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-brand" aria-hidden="true" /> Engagement and test scores
                </h3>
                <div className="mt-4 h-64">
                    {engagementData.length === 0 ? (
                        <p className="dashboard-empty flex h-full items-center justify-center">
                            Engagement scores will appear after students complete assigned tests.
                        </p>
                    ) : (
                    <ResponsiveContainer width="100%" height="100%" minHeight={250} minWidth={0}>
                        <RechartsLineChart data={engagementData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                            <XAxis dataKey="week" axisLine={false} tickLine={false} tick={AXIS_TICK} />
                            <YAxis axisLine={false} tickLine={false} tick={AXIS_TICK} />
                            <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                            <Line type="monotone" dataKey="score" stroke="var(--brand)" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }} activeDot={{ r: 6 }} />
                        </RechartsLineChart>
                    </ResponsiveContainer>
                    )}
                </div>
            </section>

            <section className="today-panel flex flex-col items-start gap-3" aria-labelledby="overview-attention">
                <h3 id="overview-attention" className="today-title flex items-center gap-2">
                    <AlertCircle className={`h-5 w-5 ${waiting ? 'text-primary-edge' : 'text-muted-ink'}`} aria-hidden="true" /> Attention required
                </h3>
                <dl className="w-full">
                    <div className="today-row flex items-baseline justify-between gap-4">
                        <dt className="text-sm font-bold text-muted-ink">Items waiting for your approval</dt>
                        <dd className="font-display text-2xl font-semibold tabular-nums text-foreground">{totalPending}</dd>
                    </div>
                    <div className="today-row flex items-baseline justify-between gap-4">
                        <dt className="text-sm font-bold text-muted-ink">Unread doubts from students</dt>
                        <dd className="font-display text-2xl font-semibold tabular-nums text-foreground">{doubtsCount}</dd>
                    </div>
                </dl>
                <button type="button" onClick={onActionNow} className="app-secondary mt-auto">
                    Action now <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
            </section>
        </div>
    );
}
