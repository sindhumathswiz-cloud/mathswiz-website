'use client';

import React, { useState } from 'react';
import {
    LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, BarChart, Bar, Cell, Legend
} from 'recharts';
import { TrendingUp, Target, Clock, Zap, BookOpen } from 'lucide-react';

interface PerformanceAnalyticsProps {
    attempts: any[];
}

type TrendFilter = 'all' | 'mock' | 'regular';

export default function PerformanceAnalytics({ attempts }: PerformanceAnalyticsProps) {
    const [trendFilter, setTrendFilter] = useState<TrendFilter>('all');

    const trendAttempts = attempts.filter((a) => {
        if (trendFilter === 'mock') return a.test?.templateType === 'MOCK_EXAM';
        if (trendFilter === 'regular') return a.test?.templateType !== 'MOCK_EXAM';
        return true;
    });

    // 1. Prepare Mastery Data (Radar Chart)
    const subjectWise = attempts.reduce((acc: any, curr: any) => {
        const subject = curr.test?.subject || 'General';
        if (!acc[subject]) acc[subject] = { total: 0, correct: 0, attempts: 0 };
        acc[subject].total += 1;
        acc[subject].correct += curr.totalCorrect;
        acc[subject].attempts += (curr.totalCorrect + curr.totalIncorrect + curr.totalSkipped) || 1;
        return acc;
    }, {});

    const masteryData = Object.keys(subjectWise).map(subject => ({
        subject,
        score: Math.round((subjectWise[subject].correct / subjectWise[subject].attempts) * 100) || 0,
        fullMark: 100
    }));

    // 2. Prepare Time vs Score (Area Chart)
    const timelineData = [...trendAttempts].reverse().map((a, i) => ({
        index: i + 1,
        score: Math.round((a.totalScore / (a.test?.totalMarks || 100)) * 100),
        accuracy: a.totalCorrect + a.totalIncorrect > 0 ? Math.round((a.totalCorrect / (a.totalCorrect + a.totalIncorrect)) * 100) : 0,
        date: new Date(a.endTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    }));

    // 3. Prepare Time Spent Analytics
    const avgTimePerQuestion = attempts.reduce((acc, curr) => acc + (curr.timeSpent || 0), 0) / 
        (attempts.reduce((acc, curr) => acc + (curr.totalCorrect + curr.totalIncorrect), 0) || 1);

    const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
    const proficiency = attempts.length > 0
        ? Math.round(attempts.reduce((acc, curr) => acc + (curr.totalScore / (curr.test?.totalMarks || 100)) * 100, 0) / attempts.length)
        : 0;
    const strikeRate = attempts.length > 0
        ? Math.round((attempts.reduce((acc, curr) => acc + curr.totalCorrect, 0) /
            (attempts.reduce((acc, curr) => acc + (curr.totalCorrect + curr.totalIncorrect), 0) || 1)) * 100)
        : 0;

    return (
        <div className="space-y-6">
            <dl className={`${PANEL} grid grid-cols-1 divide-y divide-border-subtle sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
                <div className="px-5 py-4 sm:px-6">
                    <dt className="flex items-center gap-2 text-sm font-bold text-muted-ink"><TrendingUp className="h-4 w-4" aria-hidden="true" />Overall Proficiency</dt>
                    <dd className="mt-1 font-display text-4xl font-semibold text-foreground tabular-nums">{proficiency}%</dd>
                    <dd className="text-sm text-muted-ink">Based on your last {attempts.length} attempts</dd>
                </div>
                <div className="px-5 py-4 sm:px-6">
                    <dt className="flex items-center gap-2 text-sm font-bold text-muted-ink"><Clock className="h-4 w-4" aria-hidden="true" />Avg Speed</dt>
                    <dd className="mt-1 font-display text-4xl font-semibold text-foreground tabular-nums">
                        {Math.round(avgTimePerQuestion / 60)}m <span className="text-2xl text-muted-ink">{Math.round(avgTimePerQuestion % 60)}s</span>
                    </dd>
                    <dd className="text-sm text-muted-ink">Per question across all tests</dd>
                </div>
                <div className="px-5 py-4 sm:px-6">
                    <dt className="flex items-center gap-2 text-sm font-bold text-muted-ink"><Zap className="h-4 w-4" aria-hidden="true" />Strike Rate</dt>
                    <dd className="mt-1 font-display text-4xl font-semibold text-foreground tabular-nums">{strikeRate}%</dd>
                    <dd className="text-sm text-muted-ink">Accuracy when attempting questions</dd>
                </div>
            </dl>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className={`${PANEL} p-5 sm:p-6`} aria-labelledby="mastery-radar">
                    <h3 id="mastery-radar" className="mb-4 flex items-center gap-2 text-lg font-bold text-foreground">
                        <Target className="h-5 w-5 text-muted-ink" aria-hidden="true" /> Topic Mastery Radar
                    </h3>
                    <div className="h-[300px] w-full">
                        {masteryData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={masteryData}>
                                    <PolarGrid stroke="var(--border-subtle)" />
                                    <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--muted-ink)', fontSize: 12, fontWeight: 'bold' }} />
                                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                    <Radar name="Mastery" dataKey="score" stroke="var(--brand)" fill="var(--brand)" fillOpacity={0.3} />
                                </RadarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center text-muted-ink">
                                <BookOpen className="mb-3 h-8 w-8" aria-hidden="true" />
                                <p className="text-sm font-bold">Complete more tests to see mastery data</p>
                            </div>
                        )}
                    </div>
                </section>

                <section className={`${PANEL} p-5 sm:p-6`} aria-labelledby="score-progression">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <h3 id="score-progression" className="flex items-center gap-2 text-lg font-bold text-foreground">
                            <TrendingUp className="h-5 w-5 text-muted-ink" aria-hidden="true" /> Score &amp; accuracy
                        </h3>
                        <div className="dashboard-tabs" role="group" aria-label="Which tests">
                            {([
                                ['all', 'All'],
                                ['mock', 'Mock Exams'],
                                ['regular', 'Regular'],
                            ] as [TrendFilter, string][]).map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setTrendFilter(value)}
                                    aria-pressed={trendFilter === value}
                                    className={`dashboard-tab ${trendFilter === value ? 'dashboard-tab-active' : ''}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="h-[300px] w-full">
                        {timelineData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={timelineData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-ink)', fontSize: 12, fontWeight: 'bold' }} dy={10} />
                                    <YAxis domain={[0, 100]} hide />
                                    <Tooltip contentStyle={{ borderRadius: '16px', border: '1px solid var(--border-subtle)', background: 'var(--surface)', color: 'var(--foreground)', boxShadow: 'var(--shadow-card)' }} />
                                    <Legend />
                                    <Area
                                        type="monotone"
                                        name="Score %"
                                        dataKey="score"
                                        stroke="var(--brand)"
                                        strokeWidth={3}
                                        fill="var(--brand)"
                                        fillOpacity={0.12}
                                        dot={{ r: 4, fill: 'var(--brand)', strokeWidth: 2, stroke: 'var(--surface)' }}
                                        activeDot={{ r: 6, strokeWidth: 0 }}
                                    />
                                    <Line type="monotone" name="Accuracy %" dataKey="accuracy" stroke="#10b981" strokeWidth={2} dot={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center text-muted-ink">
                                <TrendingUp className="mb-3 h-8 w-8" aria-hidden="true" />
                                <p className="text-sm font-bold">Attempt your first test to track progress</p>
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}
