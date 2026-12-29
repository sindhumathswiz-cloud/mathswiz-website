'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
    PieChart, Pie, Cell, LineChart, Line, AreaChart, Area 
} from 'recharts';
import {
    ChevronLeft,
    Target,
    Zap,
    Clock,
    AlertCircle,
    CheckCircle2,
    Trophy,
    Timer,
    MousePointer2,
    Calendar,
    ArrowUpRight,
    Sparkles,
    BookX,
    PartyPopper
} from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import { isWrittenType } from '@/lib/exam-view';
import { decodeImageRefs } from '@/lib/answer-images';
import QuestionTrustBadge from '@/components/QuestionTrustBadge';
import ExamQualityPanel from './ExamQualityPanel';
import SectionTimingPanel from '@/components/analytics/SectionTimingPanel';
import toast from 'react-hot-toast';
import AskDoubtButton from '@/components/doubts/AskDoubtButton';
import { MISTAKE_TYPES, tallyMistakes } from '@/lib/mistake-types';

export default function PerformanceAnalytics() {
    const params = useParams();
    const router = useRouter();
    const attemptId = params.attemptId;
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, [attemptId]);

    const fetchData = async () => {
        try {
            const res = await fetch(`/api/student/performance/${attemptId}`);
            if (!res.ok) throw new Error('Failed to fetch performance data');
            const json = await res.json();
            setData(json);
        } catch (err) {
            toast.error("Could not load performance report");
        } finally {
            setLoading(false);
        }
    };

    if (loading) return (
        <div className="min-h-full bg-background" role="status" aria-label="Generating Neural Insights">
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
                <div className="h-9 w-80 max-w-full rounded-full bg-surface-muted motion-safe:animate-pulse" />
                <div className="h-24 rounded-3xl bg-surface-muted motion-safe:animate-pulse" />
                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="h-80 rounded-3xl bg-surface-muted motion-safe:animate-pulse" />
                    <div className="h-80 rounded-3xl bg-surface-muted motion-safe:animate-pulse lg:col-span-2" />
                </div>
                <p className="text-sm font-bold text-muted-ink">Generating Neural Insights</p>
            </div>
        </div>
    );

    if (!data) return (
        <div className="min-h-full bg-background p-6 md:p-10">
            <p role="alert" className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-rose-50 p-6 font-bold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">Error loading data.</p>
        </div>
    );

    const { attempt, behavioral, rank, totalTakers, mathswizPercentile, percentileEstimate, responseInsights, recommendedAction, examAnalysis } = data;
    const insightByResponseId = new Map((responseInsights || []).map((ri: any) => [ri.responseId, ri]));
    const mistakeSummary = tallyMistakes(attempt.responses.map((r: any) => r.mistakeType));

    // The student says why they got a question wrong; saved at once, and the summary above updates.
    const setMistake = async (responseId: string, mistakeType: string | null) => {
        const previous = data;
        setData({ ...data, attempt: { ...attempt, responses: attempt.responses.map((r: any) => (r.id === responseId ? { ...r, mistakeType } : r)) } });
        const res = await fetch(`/api/student/performance/${attemptId}/mistake`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ responseId, mistakeType }),
        });
        if (!res.ok) {
            setData(previous);
            toast.error('Could not save that. Try again.');
        }
    };

    const ERROR_TYPE_LABEL: Record<string, string> = {
        SKIPPED: 'Skipped',
        CARELESS: 'Careless',
        NEEDS_REVIEW: 'Needs Review',
        COMMON_MISTAKE: 'Common Mistake',
    };
    const CONFIDENCE_STYLE: Record<string, string> = {
        HIGH: 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
        MEDIUM: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-accent-warm/10 dark:text-accent-warm dark:border-accent-warm/20',
        LOW: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',
    };

    // Data for charts
    const behavioralData = [
        { name: 'Perfect', value: behavioral.perfect, color: '#10b981', detail: 'Correct & Efficient' },
        { name: 'Overtime', value: behavioral.overtime, color: '#6366f1', detail: 'Correct but Slow' },
        { name: 'Too Fast', value: behavioral.tooFast, color: '#f59e0b', detail: 'Guessed / Lucky' },
        { name: 'Wasted', value: behavioral.wasted, color: '#f43f5e', detail: 'Incorrect & Slow' },
    ].filter(d => d.value > 0);

    const timeSeriesData = attempt.responses.map((r: any, i: number) => ({
        index: i + 1,
        time: Math.round(r.timeSpent),
        status: r.status === 'OVER_LIMIT' || isWrittenType(r.question?.type, r.question?.options) ? 'Not scored' : r.isCorrect ? 'Correct' : 'Incorrect',
        median: behavioral.medianTime
    }));

    return (
        <div className="min-h-full bg-background pb-16">
            <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
                <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex items-start gap-3">
                        <button onClick={() => router.back()} aria-label="Back" className="app-secondary h-11 w-11 shrink-0 px-0">
                            <ChevronLeft className="h-5 w-5" aria-hidden />
                        </button>
                        <div className="min-w-0">
                            <h1 className="font-display text-3xl font-semibold text-foreground">Post-Exam Intelligence</h1>
                            <p className="mt-1 text-base font-bold text-muted-ink">{attempt.test?.title || 'Practice Session'}</p>
                        </div>
                    </div>
                    <div className="sm:text-right">
                        <p className="text-sm font-bold text-muted-ink">Score Achieved</p>
                        <p className="text-4xl font-black leading-none text-foreground tabular-nums" suppressHydrationWarning>{attempt.totalScore}</p>
                    </div>
                </header>

                {/* Score summary: one strip of figures */}
                <dl className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] grid grid-cols-2 divide-border-subtle md:grid-cols-4 md:divide-x">
                    {[
                        { label: 'Total Questions', value: attempt.responses.length, icon: MousePointer2, color: 'text-slate-600 dark:text-slate-400', },
                        { label: 'Accuracy', value: `${attempt.totalCorrect + attempt.totalIncorrect > 0 ? Math.round((attempt.totalCorrect / (attempt.totalCorrect + attempt.totalIncorrect)) * 100) : 0}%`, icon: Target, color: 'text-emerald-600 dark:text-emerald-400', },
                        { label: 'Avg Time/Q', value: `${Math.round(behavioral.medianTime)}s`, icon: Clock, color: 'text-blue-600 dark:text-sky-400', },
                        { label: 'Rank', value: rank ? `${rank}/${totalTakers}` : 'Not available', icon: Trophy, color: 'text-amber-600 dark:text-accent-warm', },
                    ].map((stat, i) => (
                        <div key={i} className="px-5 py-4 sm:px-6">
                            <dt className="flex items-center gap-1.5 text-sm font-bold text-muted-ink"><stat.icon className={`h-4 w-4 ${stat.color}`} aria-hidden />{stat.label}</dt>
                            <dd className="mt-1 text-2xl font-black text-foreground tabular-nums">{stat.value}</dd>
                        </div>
                    ))}
                </dl>

                {/* Recommended Next Action */}
                {recommendedAction && recommendedAction.type !== 'KEEP_GOING' && (
                    <div className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] flex flex-col items-start justify-between gap-5 border-l-4 !border-l-primary p-6 md:flex-row md:items-center">
                        <div className="flex items-start gap-3">
                            {recommendedAction.type === 'REVIEW_MISTAKES' ? <BookX className="mt-1 h-5 w-5 shrink-0 text-muted-ink" aria-hidden /> : <Sparkles className="mt-1 h-5 w-5 shrink-0 text-muted-ink" aria-hidden />}
                            <div>
                                <h2 className="mb-1 text-sm font-bold text-muted-ink">Recommended Next Action</h2>
                                {recommendedAction.type === 'REVIEW_MISTAKES' ? (
                                    <h3 className="text-lg font-black text-foreground">You have {recommendedAction.count} mistake{recommendedAction.count === 1 ? '' : 's'} due for review</h3>
                                ) : (
                                    <h3 className="text-lg font-black text-foreground">Practice your weakest topic from this attempt: {recommendedAction.topic}</h3>
                                )}
                            </div>
                        </div>
                        <button
                            onClick={() => router.push(recommendedAction.type === 'REVIEW_MISTAKES' ? '/student/practice?mode=mistakes' : '/student/practice?mode=smart')}
                            className="app-primary shrink-0"
                        >
                            {recommendedAction.type === 'REVIEW_MISTAKES' ? 'Review Mistakes' : 'Start Smart Practice'}
                        </button>
                    </div>
                )}
                {recommendedAction && recommendedAction.type === 'KEEP_GOING' && (
                    <div className="flex items-center gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                        <PartyPopper className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
                        <div>
                            <h2 className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Recommended Next Action</h2>
                            <p className="font-black text-emerald-900 dark:text-emerald-200">Nothing urgent: keep up the momentum!</p>
                        </div>
                    </div>
                )}

                {rank && totalTakers > 0 && (
                    <section aria-labelledby="standing-title" className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] p-6 sm:p-8">
                        <h2 id="standing-title" className="font-display text-2xl font-semibold text-foreground">Where you stand</h2>
                        <dl className="mt-6 grid gap-6 sm:grid-cols-3">
                            <div>
                                <dt className="text-sm font-bold text-muted-ink">Rank among Mathswiz students</dt>
                                <dd className="mt-1 text-3xl font-black tabular-nums text-foreground">{rank} <span className="text-base font-bold text-muted-ink">of {totalTakers}</span></dd>
                            </div>
                            <div>
                                <dt className="text-sm font-bold text-muted-ink">Mathswiz percentile</dt>
                                <dd className="mt-1 text-3xl font-black tabular-nums text-foreground">{mathswizPercentile != null ? mathswizPercentile : 'Not yet'}</dd>
                                <dd className="mt-1 text-sm text-muted-ink">{mathswizPercentile != null ? 'Share of students who took this test and scored the same as you or less, worked out the way NTA does it.' : 'Shown once at least 5 students have taken this test.'}</dd>
                            </div>
                            {percentileEstimate && (
                                <div>
                                    <dt className="text-sm font-bold text-muted-ink">All-India estimate</dt>
                                    <dd className="mt-1 text-3xl font-black tabular-nums text-foreground">≈ {percentileEstimate.percentile}</dd>
                                    <dd className="mt-1 text-sm text-muted-ink">
                                        An estimate, not official. If you scored the same share of marks in the full paper ({percentileEstimate.equivalentMarks} of {percentileEstimate.maxMarks}), from {percentileEstimate.sourceUrl ? <a href={percentileEstimate.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus">{percentileEstimate.sourceName}</a> : percentileEstimate.sourceName}: {percentileEstimate.label}.
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </section>
                )}

                {examAnalysis && <ExamQualityPanel analysis={examAnalysis} />}

                <SectionTimingPanel attemptId={String(attemptId)} />

                {/* Behavioral & Time Analytics */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    {/* Behavioral categorization (The "Embibe" Look) */}
                    <div className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] flex flex-col p-6 lg:col-span-1">
                        <div className="mb-6">
                            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-foreground"><Zap className="h-5 w-5 text-muted-ink" aria-hidden />Behavioral Breakdown</h2>
                            <p className="mt-1 text-sm text-muted-ink">How your decisions impacted your final score.</p>
                        </div>

                        <div className="mb-6 h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={behavioralData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                        {behavioralData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>

                        <ul className="divide-y divide-border-subtle">
                            {behavioralData.map((d, i) => (
                                <li key={i} className="flex items-center justify-between py-3">
                                    <div className="flex items-center gap-3">
                                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: d.color }} aria-hidden></span>
                                        <div>
                                            <p className="text-sm font-black text-foreground">{d.name}</p>
                                            <p className="text-sm text-muted-ink">{d.detail}</p>
                                        </div>
                                    </div>
                                    <span className="text-lg font-black text-foreground tabular-nums">{d.value}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Time Series Chart */}
                    <div className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] p-6 lg:col-span-2">
                        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-foreground"><Timer className="h-5 w-5 text-muted-ink" aria-hidden />Temporal Flow</h2>
                                <p className="mt-1 text-sm text-muted-ink">Timeline of exertion vs accuracy across the paper.</p>
                            </div>
                            <div className="flex items-center gap-4 text-sm font-bold text-muted-ink">
                                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden></span> Correct</span>
                                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden></span> Incorrect</span>
                            </div>
                        </div>

                        <div className="h-[360px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={timeSeriesData}>
                                    <defs>
                                        <linearGradient id="colorTime" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="index" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} unit="s" />
                                    <Tooltip 
                                        cursor={{ stroke: '#e2e8f0', strokeWidth: 1 }}
                                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                    />
                                    <Line type="monotone" dataKey="median" stroke="#94a3b8" strokeDasharray="5 5" dot={false} strokeWidth={1} />
                                    <Area type="monotone" dataKey="time" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorTime)" dot={(props: any) => {
                                        const { cx, cy, payload } = props;
                                        const isCorrect = payload.status === 'Correct';
                                        return <circle cx={cx} cy={cy} r={5} fill={isCorrect ? '#10b981' : payload.status === 'Not scored' ? '#94a3b8' : '#f43f5e'} stroke="white" strokeWidth={2} />;
                                    }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Granular Response Audit */}
                <div className="rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                    <div className="border-b border-border-subtle p-6 sm:px-8">
                        <h2 className="font-display text-xl font-semibold text-foreground">Response Audit</h2>
                        <p className="mt-1 text-sm text-muted-ink">Step-by-step review of all attempted vectors.</p>
                    </div>
                    {mistakeSummary.length > 0 && (
                        <div className="border-b border-border-subtle bg-amber-50 px-6 py-5 dark:bg-amber-400/5 sm:px-8">
                            <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">Why you lost marks</h3>
                            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                                {mistakeSummary.map((m) => (
                                    <li key={m.value} className="text-sm text-foreground">
                                        <span className="font-black">{m.label}: {m.count}</span>. {m.fix}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <div className="divide-y divide-border-subtle">
                        {attempt.responses.map((r: any, i: number) => {
                            const insight = insightByResponseId.get(r.id) as { errorType: string | null; confidence: string | null } | undefined;
                            return (
                            <div key={i} className="p-6 sm:p-8">
                                <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
                                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-foreground text-lg font-black text-background tabular-nums">
                                        {i + 1}
                                    </span>
                                    <div className="min-w-0 flex-1 space-y-5">
                                        {(insight?.errorType || insight?.confidence) && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                {insight.errorType && (
                                                    <span className="rounded-full border border-border-subtle bg-surface-muted px-3 py-1 text-xs font-bold text-foreground">
                                                        {ERROR_TYPE_LABEL[insight.errorType] || insight.errorType}
                                                    </span>
                                                )}
                                                {insight.confidence && (
                                                    <span className={`rounded-full border px-3 py-1 text-xs font-bold ${CONFIDENCE_STYLE[insight.confidence]}`}>
                                                        {String(insight.confidence).charAt(0) + String(insight.confidence).slice(1).toLowerCase()} confidence
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        <div className="prose prose-slate dark:prose-invert max-w-none">
                                            <MathRenderer content={r.question.content} /><QuestionFigures questionId={r.questionId} />
                                        </div>

                                        {isWrittenType(r.question.type, r.question.options) && (
                                            <div className="rounded-2xl border border-border-subtle bg-surface-muted p-4">
                                                <p className="text-sm font-bold text-muted-ink">Your written answer</p>
                                                <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-foreground">{r.subjectiveText || (decodeImageRefs(r.subjectiveImage).length > 0 ? '' : 'No answer given')}</p>
                                                {decodeImageRefs(r.subjectiveImage).length > 0 && (
                                                    <ul className="mt-2 flex flex-wrap gap-3" aria-label="Photos of your working">
                                                        {decodeImageRefs(r.subjectiveImage).map((url, i) => (
                                                            <li key={url}><a href={url} target="_blank" rel="noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={url} alt={`Photo ${i + 1} of your working`} className="h-24 w-24 rounded-xl border border-border-subtle object-cover" /></a></li>
                                                        ))}
                                                    </ul>
                                                )}
                                                <p className="mt-3 text-sm font-bold text-foreground">
                                                    {r.reviewStatus === 'PENDING' ? 'Waiting for your teacher to mark this.' : r.reviewStatus === 'REVIEWED' ? `Marked: ${r.marksAwarded}` : 'Not marked.'}
                                                </p>
                                                {r.teacherFeedback && <p className="mt-1 text-sm text-muted-ink">{r.teacherFeedback}</p>}
                                                {r.reviewStatus !== 'PENDING' && r.question.explanation && (
                                                    <details className="mt-3">
                                                        <summary className="min-h-10 cursor-pointer py-2 text-sm font-bold text-brand focus-visible:outline-2 focus-visible:outline-focus">Compare with the printed solution</summary>
                                                        <div className="mt-2 text-sm text-foreground"><MathRenderer content={r.question.explanation} /></div>
                                                    </details>
                                                )}
                                            </div>
                                        )}

                                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                            {!isWrittenType(r.question.type, r.question.options) && <div className={`p-4 rounded-2xl border ${r.status === 'OVER_LIMIT' ? 'bg-surface-muted border-border-subtle text-foreground' : r.isCorrect ? 'bg-emerald-50 border-emerald-100 text-emerald-900 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300' : 'bg-rose-50 border-rose-100 text-rose-900 dark:bg-rose-500/10 dark:border-rose-500/20 dark:text-rose-300'} flex items-center gap-3`}>
                                                {r.isCorrect ? <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden /> : <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />}
                                                <div>
                                                    <p className="text-sm font-bold opacity-80">Your Response</p>
                                                    <p className="text-sm font-bold">
                                                        {r.question.type === 'INTEGER' && r.selectedOption ? `Answer ${r.selectedOption}` : `Option ${r.selectedOption || 'Skipped'}`}{' '}
                                                        {r.status === 'OVER_LIMIT' ? '(Not scored: over the attempt limit)' : r.isCorrect ? '(Correct)' : '(Incorrect)'}
                                                    </p>
                                                </div>
                                            </div>}
                                            <div className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface-muted p-4 text-foreground">
                                                <Clock className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden />
                                                <div>
                                                    <p className="text-sm font-bold text-muted-ink">Time Invested</p>
                                                    <p className="text-sm font-bold tabular-nums">{Math.round(r.timeSpent)} seconds</p>
                                                </div>
                                            </div>
                                        </div>

                                        {!r.isCorrect && r.status !== 'OVER_LIMIT' && !isWrittenType(r.question.type, r.question.options) && (
                                            <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-brand/20 dark:bg-brand/5">
                                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                                    <p className="flex items-center gap-2 text-sm font-bold text-indigo-800 dark:text-brand">
                                                        <ArrowUpRight className="h-4 w-4" aria-hidden /> Conceptual Resolution
                                                    </p>
                                                    <QuestionTrustBadge status={r.question.status} verificationStatus={r.question.verificationStatus} />
                                                </div>
                                                <div className="text-sm font-medium text-foreground">
                                                    <MathRenderer content={r.question.explanation || 'Solution not available.'} />
                                                </div>
                                            </div>
                                        )}

                                        {!r.isCorrect && r.status !== 'OVER_LIMIT' && !isWrittenType(r.question.type, r.question.options) && (
                                            <fieldset>
                                                <legend className="mb-2 text-sm font-bold text-muted-ink">Why did you {r.selectedOption ? 'get this wrong' : 'leave this'}?</legend>
                                                <div className="flex flex-wrap gap-2">
                                                    {MISTAKE_TYPES.map((t) => {
                                                        const chosen = r.mistakeType === t.value;
                                                        return (
                                                            <button key={t.value} type="button" aria-pressed={chosen}
                                                                onClick={() => setMistake(r.id, chosen ? null : t.value)}
                                                                className={`min-h-10 rounded-full border px-3.5 text-sm font-bold transition-[background-color,border-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px ${chosen ? 'border-foreground bg-foreground text-background' : 'border-border-subtle bg-surface text-foreground hover:bg-surface-muted'}`}>
                                                                {t.label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </fieldset>
                                        )}

                                        <AskDoubtButton questionId={r.questionId} />
                                    </div>
                                </div>
                            </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
