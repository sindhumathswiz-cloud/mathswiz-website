'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ChevronLeft, CheckCircle, XCircle, Clock, Target, Bot, MinusCircle } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';

export default function PerformanceClient({ 
    attempt, 
    topper, 
    averageScore = 0, 
    totalTakers = 0,
    batchName = "Class",
    rank = null,
}: { 
    attempt: any, 
    topper: any, 
    averageScore?: number, 
    totalTakers?: number,
    batchName?: string,
    rank?: number | null
}) {
    
    const accuracy = attempt.totalCorrect + attempt.totalIncorrect > 0 
        ? Math.round((attempt.totalCorrect / (attempt.totalCorrect + attempt.totalIncorrect)) * 100) 
        : 0;
        
    const topperAccuracy = topper && (topper.totalCorrect + topper.totalIncorrect > 0)
        ? Math.round((topper.totalCorrect / (topper.totalCorrect + topper.totalIncorrect)) * 100)
        : null;

    // A) Behavioral Analytics Buckets
    const behavioralData = useMemo(() => {
        let perfect = 0;
        let wasted = 0;
        let overtimeCorrect = 0;
        let tooFastCorrect = 0;
        let normalIncorrect = 0;

        attempt.responses.forEach((r: any) => {
            if (r.status === 'SKIPPED') return;
            if (r.isCorrect) {
                if (r.timeSpent < 10) tooFastCorrect++;
                else if (r.timeSpent > 120) overtimeCorrect++;
                else perfect++;
            } else {
                if (r.timeSpent > 120) wasted++;
                else normalIncorrect++;
            }
        });

        return [
            { name: 'Perfect (Optimal Time)', value: perfect, color: '#10b981' },
            { name: 'Too Fast (Guessing?)', value: tooFastCorrect, color: '#f59e0b' },
            { name: 'Overtime Correct', value: overtimeCorrect, color: '#3b82f6' },
            { name: 'Wasted (Wrong & Slow)', value: wasted, color: '#ef4444' },
            { name: 'Normal Incorrect', value: normalIncorrect, color: '#f87171' }
        ].filter(d => d.value > 0);
    }, [attempt.responses]);

    // B) Topic Mastery (Radar Chart)
    const radarData = useMemo(() => {
        const topicStats: Record<string, { total: number, correct: number }> = {};
        attempt.responses.forEach((r: any) => {
            const tags = Array.isArray(r.question?.tags) && r.question.tags.length > 0 
                ? r.question.tags 
                : ['General Math'];
                
            tags.forEach((tag: string) => {
                if (!topicStats[tag]) topicStats[tag] = { total: 0, correct: 0 };
                topicStats[tag].total++;
                if (r.isCorrect) topicStats[tag].correct++;
            });
        });

        return Object.keys(topicStats).map(tag => ({
            subject: tag.length > 15 ? tag.substring(0, 15) + '...' : tag,
            accuracy: Math.round((topicStats[tag].correct / topicStats[tag].total) * 100),
            fullMark: 100
        }));
    }, [attempt.responses]);

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}m ${s}s`;
    };

    const PANEL = 'rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] md:p-8';
    const scoreRows = [
        { label: `Your score (rank ${rank ? `#${rank}` : 'not available'})`, score: attempt.totalScore, acc: `${accuracy}% accuracy` },
        { label: `${batchName} average`, score: Number(averageScore.toFixed(1)), acc: attempt.totalScore > averageScore
            ? `+${(attempt.totalScore - averageScore).toFixed(1)} above average`
            : `${(averageScore - attempt.totalScore).toFixed(1)} below average` },
        { label: 'Test topper', score: topper?.totalScore || attempt.totalScore, acc: `${topperAccuracy || accuracy}% accuracy` },
    ];
    const maxScore = Math.max(1, ...scoreRows.map((s) => s.score));

    return (
        <div className="min-h-full bg-background text-foreground">
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
                <header className="flex items-start gap-3">
                    <Link href="/student/dashboard" aria-label="Back to dashboard" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-muted">
                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </Link>
                    <div>
                        <h1 className="font-display text-3xl font-semibold">Deep Analytics Report</h1>
                        <p className="mt-1 text-sm text-muted-ink">{attempt.test?.title}, session recorded on {new Date(attempt.endTime).toLocaleString('en-IN')}</p>
                    </div>
                </header>

                <section className={PANEL} aria-labelledby="benchmark-heading">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 id="benchmark-heading" className="font-display text-2xl font-semibold">Comparative Benchmarking</h2>
                        <p className="text-sm font-bold text-muted-ink">{totalTakers} Participants</p>
                    </div>
                    <dl className="mt-6 space-y-4">
                        {scoreRows.map((s, i) => (
                            <div key={s.label}>
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <dt className="text-sm font-bold text-muted-ink">{s.label}</dt>
                                    <dd className="text-sm text-muted-ink"><span className="mr-2 font-display text-2xl font-semibold text-foreground">{s.score}</span>{s.acc}</dd>
                                </div>
                                <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                                    <div className={`h-full rounded-full ${i === 0 ? 'bg-foreground' : i === 2 ? 'bg-emerald-500' : 'bg-muted-ink/40'}`} style={{ width: `${Math.max(2, (s.score / maxScore) * 100)}%` }} />
                                </div>
                            </div>
                        ))}
                    </dl>
                </section>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <section className={`${PANEL} flex flex-col`}>
                        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><Clock className="h-5 w-5 text-muted-ink" aria-hidden="true" /> Time Management & Behavior</h2>
                        <p className="mt-1 text-sm text-muted-ink">Breakdown of how you spent your time across all questions.</p>
                        <div className="mt-4 flex min-h-[300px] flex-1 items-center justify-center">
                            {behavioralData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={300}>
                                    <PieChart>
                                        <Pie data={behavioralData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value" stroke="none">
                                            {behavioralData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip formatter={(value) => [`${value} Questions`, 'Count']} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: 'var(--shadow-card)' }} itemStyle={{ fontWeight: 'bold' }} />
                                        <Legend verticalAlign="bottom" height={36} iconType="circle" formatter={(value) => <span className="text-xs font-bold text-muted-ink">{value}</span>} />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <p className="text-sm font-bold text-muted-ink">Not enough data.</p>
                            )}
                        </div>
                    </section>

                    <section className={`${PANEL} flex flex-col`}>
                        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><Target className="h-5 w-5 text-muted-ink" aria-hidden="true" /> Topic Mastery Web</h2>
                        <p className="mt-1 text-sm text-muted-ink">Your accuracy footprint mapped across all tested subjects.</p>
                        <div className="mt-4 flex min-h-[300px] flex-1 items-center justify-center">
                            {radarData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={300}>
                                    <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                                        <PolarGrid stroke="var(--border-subtle)" />
                                        <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--muted-ink)', fontSize: 12, fontWeight: 'bold' }} />
                                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                        <Radar name="Accuracy %" dataKey="accuracy" stroke="var(--brand)" fill="var(--brand)" fillOpacity={0.3} />
                                        <Tooltip formatter={(value) => [`${value}%`, 'Accuracy']} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: 'var(--shadow-card)' }} />
                                    </RadarChart>
                                </ResponsiveContainer>
                            ) : (
                                <p className="text-sm font-bold text-muted-ink">No topic tags available.</p>
                            )}
                        </div>
                    </section>
                </div>

                <section className={PANEL} aria-labelledby="review-heading">
                    <h2 id="review-heading" className="font-display text-2xl font-semibold">Question Review</h2>
                    <p className="mt-1 text-sm text-muted-ink">Step-by-step breakdown of your performance.</p>

                    <ol className="mt-6 divide-y divide-border-subtle border-t border-border-subtle">
                        {attempt.responses.map((r: any, idx: number) => {
                            const isCorrect = r.isCorrect;
                            const isSkipped = r.status === 'SKIPPED';
                            const Icon = isSkipped ? MinusCircle : (isCorrect ? CheckCircle : XCircle);
                            const tone = isSkipped ? 'text-muted-ink' : (isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400');
                            const status = isSkipped ? 'Skipped' : (isCorrect ? 'Correct' : 'Wrong');

                            return (
                                <li key={r.id} className="py-6">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className={`flex items-center gap-2 text-sm font-bold ${tone}`}><Icon className="h-5 w-5" aria-hidden="true" /> Q {idx + 1}, {status}</p>
                                        <p className="flex items-center gap-1 text-sm font-bold text-muted-ink"><Clock className="h-4 w-4" aria-hidden="true" /> {formatTime(r.timeSpent)}</p>
                                    </div>

                                    <div className="mt-3 overflow-x-auto text-foreground">
                                        <MathRenderer content={r.question?.content || 'Question content missing'} /><QuestionFigures questionId={r.questionId} />
                                    </div>

                                    {!isSkipped && (
                                        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
                                            <div className="rounded-2xl bg-surface-muted p-3">
                                                <dt className="text-sm font-bold text-muted-ink">Your Ans</dt>
                                                <dd className={`font-bold ${tone}`}>{r.selectedOption || 'N/A'}</dd>
                                            </div>
                                            {!isCorrect && (
                                                <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
                                                    <dt className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Correct</dt>
                                                    <dd className="font-bold text-emerald-700 dark:text-emerald-300">{r.question?.correctAnswer || 'N/A'}</dd>
                                                </div>
                                            )}
                                        </dl>
                                    )}

                                    {r.question?.solution_latex && (
                                        <div className="mt-4">
                                            <p className="text-sm font-bold text-muted-ink">Solution</p>
                                            <div className="mt-1 text-sm text-foreground">
                                                <MathRenderer content={r.question.solution_latex} />
                                            </div>
                                        </div>
                                    )}

                                    {!isCorrect && !isSkipped && (
                                        <Link href={`/student/doubt-buddy?questionId=${r.questionId}`} className="app-secondary mt-4 inline-flex">
                                            <Bot className="h-4 w-4" aria-hidden="true" /> Ask Doubt Buddy AI
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </section>
            </div>
        </div>
    );
}
