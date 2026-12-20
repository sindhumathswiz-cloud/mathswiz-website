'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, CalendarDays } from 'lucide-react';

type Tone = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky';

export interface TodayMetric {
    label: string;
    value: string | number;
    hint?: string;
    icon: LucideIcon;
    tone?: Tone;
}

export interface TodayPriority {
    title: string;
    detail: string;
    tone?: 'neutral' | 'attention' | 'success';
}

export interface TodayAction {
    label: string;
    href?: string;
    onClick?: () => void;
    icon: LucideIcon;
}

interface TodayDashboardProps {
    role: string;
    title: string;
    description: string;
    metrics: TodayMetric[];
    priorities: TodayPriority[];
    actions: TodayAction[];
}

// Tone is kept in the props for callers; on screen it is a marker on the row, never a tinted icon tile.
const priorityTones = {
    neutral: "today-row",
    attention: "today-row today-row--attention",
    success: "today-row today-row--success",
};

export function TodayDashboard({ role, title, description, metrics, priorities, actions }: TodayDashboardProps) {
    const dateLabel = new Intl.DateTimeFormat('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    }).format(new Date());

    return (
        <section className="today-shell" aria-labelledby="today-heading">
            <div className="today-hero">
                <div className="max-w-3xl">
                    <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold text-slate-300 dark:text-muted-ink">
                        <span>{role}</span>
                        <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" aria-hidden="true" />{dateLabel}</span>
                    </p>
                    <h1 id="today-heading" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
                    <p className="mt-3 max-w-2xl text-base leading-7 text-slate-300 dark:text-muted-ink">{description}</p>
                </div>
            </div>

            <div className="today-metrics">
                {metrics.map(({ label, value, hint }) => (
                    <article key={label} className="today-card" aria-label={`${label}: ${value}`}>
                        <p className="text-sm font-bold text-muted-ink">{label}</p>
                        <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-foreground">{value}</p>
                        {hint && <p className="mt-1 text-sm text-muted-ink">{hint}</p>}
                    </article>
                ))}
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
                <div className="today-panel">
                    <h2 className="today-title">Your priorities</h2>
                    <ul className="mt-3">
                        {priorities.map(({ title: priorityTitle, detail, tone = "neutral" }) => (
                            <li key={`${priorityTitle}-${detail}`} className={priorityTones[tone]}>
                                <p className="font-bold text-foreground">{priorityTitle}</p>
                                <p className="mt-0.5 text-sm text-muted-ink">{detail}</p>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="today-panel">
                    <h2 className="today-title">Quick actions</h2>
                    <div className="mt-3">
                        {actions.map(({ label, href, onClick, icon: Icon }) => {
                            const content = <><span className="inline-flex items-center gap-3"><Icon className="h-5 w-5 text-brand" aria-hidden="true" />{label}</span><ArrowRight className="h-4 w-4 text-muted-ink" aria-hidden="true" /></>;
                            const className = "today-action";
                            return href
                                ? <Link key={label} href={href} className={className}>{content}</Link>
                                : <button key={label} type="button" onClick={onClick} className={className}>{content}</button>;
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
}
