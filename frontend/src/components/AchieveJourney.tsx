'use client';

import React from 'react';
import { Target, TrendingUp, Gauge, Briefcase, GraduationCap } from 'lucide-react';

interface AchieveJourneyProps {
    goal: { targetExam: string; targetScore: number } | null;
    attempts: any[];
    progress: any[];
}

export default function AchieveJourney({ goal, attempts, progress }: AchieveJourneyProps) {
    if (!goal) return (
        <div className="dashboard-empty">
            <Target className="mx-auto mb-3 h-8 w-8 text-muted-ink" aria-hidden="true" />
            <p className="text-base font-bold text-foreground">Target Goal Not Set</p>
            <p className="mx-auto mt-1 max-w-sm">Set your dream exam and target score in the Performance tab to start your achievement journey.</p>
        </div>
    );

    const avgScore = attempts.length > 0 
        ? Math.round(attempts.reduce((acc, curr) => acc + curr.totalScore, 0) / attempts.length)
        : 0;
    
    const gap = Math.max(0, goal.targetScore - avgScore);
    const progressPct = Math.min(100, Math.round((avgScore / goal.targetScore) * 100));

    const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
    const STATUS: Record<string, { label: string; tone: string }> = {
        COMPLETED: { label: 'Completed', tone: 'text-emerald-700 dark:text-emerald-400' },
        IN_PROGRESS: { label: 'In progress', tone: 'text-foreground' },
        UPCOMING: { label: 'Upcoming', tone: 'text-muted-ink' },
        ELITE: { label: 'Elite', tone: 'text-muted-ink' },
    };
    const milestones = [
        { label: 'Foundation Mastery', status: 'COMPLETED', icon: Briefcase },
        { label: 'Speed Calibration', status: progressPct > 40 ? 'COMPLETED' : 'IN_PROGRESS', icon: Gauge },
        { label: 'Critical Gap Closure', status: progressPct > 70 ? 'COMPLETED' : 'UPCOMING', icon: Target },
        { label: `${goal.targetExam} Excellence`, status: 'ELITE', icon: GraduationCap },
    ];

    return (
        <div className="space-y-6">
            <section className={`${PANEL} grid gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center`} aria-labelledby="goal-heading">
                <div>
                    <p className="text-sm font-bold text-muted-ink">The Ultimate Goal</p>
                    <h2 id="goal-heading" className="mt-1 font-display text-3xl font-semibold text-foreground sm:text-4xl">Cracking {goal.targetExam}</h2>
                    <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
                        <div>
                            <dt className="text-sm font-bold text-muted-ink">Target Score</dt>
                            <dd className="font-display text-3xl font-semibold text-foreground tabular-nums">{goal.targetScore}</dd>
                        </div>
                        <div>
                            <dt className="text-sm font-bold text-muted-ink">Current Status</dt>
                            <dd className="font-display text-3xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">{avgScore}</dd>
                        </div>
                        <div>
                            <dt className="text-sm font-bold text-muted-ink">Marks to Close</dt>
                            <dd className="font-display text-3xl font-semibold text-foreground tabular-nums">{gap}</dd>
                        </div>
                        <div>
                            <dt className="text-sm font-bold text-muted-ink">Consistency Level</dt>
                            <dd className="font-display text-3xl font-semibold text-foreground">{attempts.length > 5 ? 'Elite' : attempts.length > 0 ? 'Rising' : 'Day 1'}</dd>
                        </div>
                    </dl>
                    <p className="mt-3 text-sm text-muted-ink">Current status is your average over {attempts.length} submitted test{attempts.length === 1 ? '' : 's'}.</p>
                </div>
                <div className="relative mx-auto flex h-40 w-40 items-center justify-center">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 192 192" aria-hidden="true">
                        <circle cx="96" cy="96" r="80" fill="transparent" stroke="var(--surface-muted)" strokeWidth="14" />
                        <circle
                            cx="96" cy="96" r="80" fill="transparent"
                            stroke="var(--primary)" strokeWidth="14"
                            strokeDasharray={2 * Math.PI * 80}
                            strokeDashoffset={(2 * Math.PI * 80) * (1 - progressPct / 100)}
                            strokeLinecap="round"
                        />
                    </svg>
                    <p className="absolute flex flex-col items-center">
                        <span className="font-display text-3xl font-semibold text-foreground">{progressPct}%</span>
                        <span className="text-sm font-bold text-muted-ink">Achieved</span>
                    </p>
                </div>
            </section>

            <section aria-labelledby="area-mastery">
                <h2 id="area-mastery" className="mb-3 font-display text-2xl font-semibold text-foreground">Area-wise Mastery</h2>
                {progress.length === 0 ? (
                    <div className="dashboard-empty">
                        <p>Analyze your practice sessions to see mastery here.</p>
                    </div>
                ) : (
                    <ul className={`${PANEL} divide-y divide-border-subtle`}>
                        {progress.slice(0, 4).map((topic, i) => (
                            <li key={i} className="px-5 py-4 sm:px-6">
                                <div className="mb-2 flex items-start justify-between gap-3">
                                    <div>
                                        <p className="font-bold text-foreground">{topic.topic}</p>
                                        <p className="text-sm text-muted-ink">Mastery Status</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-lg font-extrabold text-foreground tabular-nums">{topic.masteryScore}%</p>
                                        {topic.currentStreak > 1 && (
                                            <p className="flex items-center justify-end gap-1 text-sm font-bold text-orange-700 dark:text-orange-400">
                                                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> {topic.currentStreak} Streak
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                                    <div className="h-full rounded-full bg-foreground" style={{ width: `${topic.masteryScore}%` }} />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className={`${PANEL} p-6 sm:p-8`} aria-labelledby="milestones">
                <h2 id="milestones" className="mb-5 font-display text-2xl font-semibold text-foreground">Milestone Forecast</h2>
                <ol className="space-y-4">
                    {milestones.map((m) => {
                        const st = STATUS[m.status];
                        return (
                            <li key={m.label} className="flex items-center gap-4">
                                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted ${st.tone}`}>
                                    <m.icon className="h-5 w-5" aria-hidden="true" />
                                </span>
                                <div>
                                    <p className="font-bold text-foreground">{m.label}</p>
                                    <p className={`text-sm font-bold ${st.tone}`}>{st.label}</p>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            </section>
        </div>
    );
}
