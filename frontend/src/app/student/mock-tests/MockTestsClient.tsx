'use client';

import React from 'react';
import Link from 'next/link';
import { ClipboardList, Clock, Calendar, PlayCircle, CheckCircle, Lock, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { summarizeMockExam, type Trend } from '@/lib/mock-exam-list';
import { Screen, ScreenHeader, EmptyState, TAG } from '../_components/screen';

interface MockTestsClientProps {
    assignments: any[];
}

const TREND: Record<Exclude<Trend, null>, { icon: typeof TrendingUp; label: string; tone: string }> = {
    UP: { icon: TrendingUp, label: 'Up on your previous attempt', tone: 'text-emerald-700 dark:text-emerald-400' },
    DOWN: { icon: TrendingDown, label: 'Down on your previous attempt', tone: 'text-rose-700 dark:text-rose-400' },
    FLAT: { icon: Minus, label: 'Same as your previous attempt', tone: 'text-muted-ink' },
};

export default function MockTestsClient({ assignments }: MockTestsClientProps) {
    return (
        <Screen>
            <ScreenHeader
                title="Mock Exams"
                description="Full-length, timed papers in the pattern of the real exam: sections, marking scheme and time limit included."
            />

            {assignments.length === 0 ? (
                <EmptyState icon={ClipboardList} title="No mock exams assigned yet." detail="When your teacher assigns a mock paper, it appears here with its sections and attempts." />
            ) : (
                <div className="space-y-4">
                    {assignments.map((assignment: any) => {
                        const now = new Date();
                        const opens = assignment.scheduledFor ? new Date(assignment.scheduledFor) : null;
                        const closes = assignment.deadline ? new Date(assignment.deadline) : null;
                        const isOpen = (!opens || now >= opens) && (!closes || now <= closes);
                        const isExpired = closes && now > closes;
                        const summary = summarizeMockExam(assignment.test ?? {});
                        const maxAttempts = assignment.maxAttempts || 1;
                        const attemptsLeft = Math.max(0, maxAttempts - summary.attemptsUsed);
                        const trend = summary.trend ? TREND[summary.trend] : null;
                        const TrendIcon = trend?.icon;
                        return (
                            // The e2e spec finds a paper as the last div.rounded-2xl holding its heading: keep that class here.
                            <div key={assignment.id} className="grid gap-5 rounded-2xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                                <div className="min-w-0">
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                        <span className={TAG}>{summary.patternName ?? 'Mock Exam'}</span>
                                        {isExpired && <span className={`${TAG} text-muted-ink`}>Expired</span>}
                                    </div>
                                    <h3 className="text-lg font-black text-foreground">{assignment.test?.title}</h3>
                                    {assignment.instructions && <p className="mt-1 text-sm text-muted-ink">{assignment.instructions}</p>}

                                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-ink tabular-nums">
                                        <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden />{assignment.test?.duration} mins</span>
                                        {summary.totalQuestions > 0 && <span>{summary.totalQuestions} questions</span>}
                                        <span>{summary.maxMarks} marks</span>
                                        {opens && <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden />Opens: {opens.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                                        {closes && <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden />Due: {closes.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                                    </div>

                                    {summary.sections.length > 0 && (
                                        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Sections">
                                            {summary.sections.map(section => (
                                                <li key={section.title} className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-bold text-foreground">
                                                    {section.title} · {section.questions}{section.rule ? ` (attempt ${section.rule})` : ''}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                <div className="flex flex-col gap-3 border-t border-border-subtle pt-4 md:min-w-56 md:items-end md:border-l md:border-t-0 md:pl-6 md:pt-0">
                                    {summary.attemptsUsed > 0 && (
                                        <div className="flex gap-6 tabular-nums md:justify-end">
                                            <p className="text-sm font-bold text-muted-ink">Best <span className="text-xl font-black text-foreground">{summary.bestScore} / {summary.maxMarks}</span></p>
                                            <p className="text-sm font-bold text-muted-ink">Last <span className="text-xl font-black text-foreground">{summary.lastScore} / {summary.maxMarks}</span></p>
                                        </div>
                                    )}
                                    {trend && TrendIcon && <p className={`inline-flex items-center gap-1 text-sm font-bold ${trend.tone}`}><TrendIcon className="h-4 w-4" aria-hidden />{trend.label}</p>}
                                    {isExpired ? (
                                        <span className="text-sm font-bold text-muted-ink">Closed</span>
                                    ) : isOpen ? (
                                        attemptsLeft === 0 ? (
                                            <span className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-muted-ink">
                                                <CheckCircle className="h-4 w-4" aria-hidden /> Max Attempts Reached
                                            </span>
                                        ) : (
                                            <>
                                                <Link href={`/student/tests/${assignment.test?.id}/take`} className="app-secondary w-full md:w-auto">
                                                    <PlayCircle className="h-4 w-4" aria-hidden /> {summary.attemptsUsed > 0 ? 'Attempt again' : 'Start Mock Exam'}
                                                </Link>
                                                <span className="text-xs font-bold text-muted-ink tabular-nums">{attemptsLeft} of {maxAttempts} attempt{maxAttempts === 1 ? '' : 's'} left</span>
                                            </>
                                        )
                                    ) : (
                                        <span className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
                                            <Lock className="h-4 w-4" aria-hidden /> Scheduled
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </Screen>
    );
}
