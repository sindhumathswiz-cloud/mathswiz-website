'use client';

import React, { useEffect, useState } from 'react';
import { Users, TrendingUp, Plus, X, CheckCircle2, ShieldAlert, MessageSquare } from 'lucide-react';
import { linkStudentAction, unlinkStudentAction } from "@/actions/parentActions";
import { toast } from "react-hot-toast";
import { useSession } from 'next-auth/react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ParentWeeklyTrend from '@/components/analytics/ParentWeeklyTrend';

type ActionCard = { title: string; detail: string; tone: 'attention' | 'neutral' | 'success'; href: string };

// A rule down the left of each line says how it reads: rose needs you, blue is for information, green is good news.
const ACTION_TONE_STYLE: Record<ActionCard['tone'], string> = {
    attention: 'border-rose-400',
    neutral: 'border-indigo-400',
    success: 'border-emerald-400',
};

type DashboardStats = {
    weeklyTimeSpentMinutes: number;
    completedThisWeek: number;
    strengths: string[];
    risks: string[];
    developing: string[];
    masteryAverage: number;
    teacherComments: { id: string; source: 'test' | 'intervention'; title: string; comment: string; at: string | null }[];
    attendancePercent: number | null;
    currentStreak: number;
    globalRank: number | null;
    recentScores: { test: string; score: number; avg: number; date: string }[];
    weeklyScoreTrend?: { week: string; score: number }[];
    weeklyTimeTrend?: { week: string; minutes: number }[];
};

/** One figure and its label, in tabular numerals: no icon tile, no card of its own. */
function Figure({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
    return (
        <div className="min-w-0 px-4 py-3">
            <dt className="text-sm font-bold text-muted-ink">{label}</dt>
            <dd className={`mt-1 truncate text-xl font-black tabular-nums ${tone ?? 'text-foreground'}`}>{value}</dd>
        </div>
    );
}

export default function ParentDashboardClient({ initialStudents = [] }: { initialStudents: any[] }) {
    const { data: session } = useSession();
    const [students, setStudents] = useState(initialStudents);
    const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
    const [studentEmail, setStudentEmail] = useState('');
    const [statsByStudent, setStatsByStudent] = useState<Record<string, DashboardStats>>({});
    const [actionCardsByStudent, setActionCardsByStudent] = useState<Record<string, ActionCard[]>>({});

    useEffect(() => {
        students.forEach((student: any) => {
            fetch(`/api/parent/dashboard?studentId=${student.id}`)
                .then((res) => res.json())
                .then((data) => {
                    if (data.success) setStatsByStudent((prev) => ({ ...prev, [student.id]: data.stats }));
                })
                .catch(() => {});
            fetch(`/api/parent/action-cards?studentId=${student.id}`)
                .then((res) => res.json())
                .then((data) => {
                    if (Array.isArray(data.cards)) setActionCardsByStudent((prev) => ({ ...prev, [student.id]: data.cards }));
                })
                .catch(() => {});
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [students.map((s: any) => s.id).join(',')]);

    const handleLinkStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await linkStudentAction((session?.user as any).id, studentEmail);
            toast.success("Student linked successfully!");
            setIsLinkModalOpen(false);
            setStudentEmail('');
            // Optional: Reload or fetch data if not handled by revalidatePath
            window.location.reload();
        } catch (error: any) {
            toast.error(error.message);
        }
    };

    const handleUnlink = async (id: string) => {
        if (window.confirm("Are you sure you want to unlink this student account?")) {
            try {
                await unlinkStudentAction(id);
                toast.success("Student unlinked.");
                window.location.reload();
            } catch (error: any) {
                toast.error(error.message);
            }
        }
    };

    return (
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="font-display text-3xl font-semibold text-foreground">Parent Portal</h1>
                    <p className="mt-1 text-base text-muted-ink">How the students linked to {(session?.user as any)?.firstName || 'Guardian'}&apos;s account are getting on.</p>
                </div>
                <button type="button" onClick={() => setIsLinkModalOpen(true)} className="app-primary">
                    <Plus className="h-4 w-4" aria-hidden="true" /> Link Student
                </button>
            </div>

            {students.length === 0 ? (
                <div className="dashboard-empty">
                    <Users className="mx-auto mb-4 h-10 w-10 text-slate-400" aria-hidden="true" />
                    <h2 className="font-display text-xl font-semibold text-foreground">No Students Linked</h2>
                    <p className="mx-auto mt-2 max-w-sm">Link your child&apos;s account using their registered email to start monitoring their progress.</p>
                    <button type="button" onClick={() => setIsLinkModalOpen(true)} className="app-secondary mt-6">
                        Link your child&apos;s account
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {students.map((student: any) => {
                        const chartData = student.testAttempts.map((att: any) => ({
                            date: new Date(att.endTime).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
                            score: att.totalScore
                        }));

                        const outstandingFee = student.enrollments.reduce((sum: number, enr: any) => {
                            return sum + enr.payments.filter((p: any) => p.status !== 'PAID').reduce((s: number, p: any) => s + p.amount, 0);
                        }, 0);

                        const stats: DashboardStats | undefined = statsByStudent[student.id];
                        const actionCards: ActionCard[] | undefined = actionCardsByStudent[student.id];

                        return (
                            <article key={student.id} aria-labelledby={`student-${student.id}`} className="min-w-0 overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                                <header className="flex items-start justify-between gap-4 border-b border-border-subtle px-6 py-5">
                                    <div className="min-w-0">
                                        <h2 id={`student-${student.id}`} className="truncate font-display text-xl font-semibold text-foreground">{student.firstName} {student.lastName}</h2>
                                        <p className="text-sm font-bold text-muted-ink">{student.class || 'No Class Assigned'}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleUnlink(student.id)}
                                        title="Unlink Student"
                                        className="inline-flex min-h-10 shrink-0 items-center rounded-xl px-3 text-sm font-bold text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-rose-50 hover:text-rose-700 active:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                                    >
                                        Unlink
                                    </button>
                                </header>

                                <dl className="grid grid-cols-2 divide-x divide-border-subtle border-b border-border-subtle">
                                    <Figure label="Fees due" value={`₹ ${outstandingFee.toLocaleString('en-IN')}`} tone={outstandingFee > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'} />
                                    <Figure label="Target" value={student.studentGoal?.targetExam || 'Not Set'} />
                                </dl>

                                {stats && (
                                    <dl className="grid grid-cols-2 divide-border-subtle border-b border-border-subtle sm:grid-cols-5 sm:divide-x">
                                        <Figure label="This week" value={`${stats.weeklyTimeSpentMinutes}m`} />
                                        <Figure label="Completed" value={stats.completedThisWeek} />
                                        <Figure label="Streak" value={`${stats.currentStreak}d`} />
                                        <Figure label="Attendance" value={stats.attendancePercent != null ? `${stats.attendancePercent}%` : 'No record'} />
                                        <Figure label="Batch rank" value={stats.globalRank != null ? `Top ${stats.globalRank}%` : 'Not ranked'} />
                                    </dl>
                                )}

                                <div className="space-y-7 px-6 py-6">
                                    {/* What can I do this week */}
                                    {actionCards && actionCards.length > 0 && (
                                        <section>
                                            <h3 className="mb-3 text-sm font-bold text-muted-ink">This week</h3>
                                            <ul className="space-y-3">
                                                {actionCards.map((card, i) => (
                                                    <li key={i} className={`border-l-4 pl-3 ${ACTION_TONE_STYLE[card.tone]}`}>
                                                        <p className="text-sm font-bold text-foreground">{card.title}</p>
                                                        <p className="mt-0.5 text-sm text-muted-ink">{card.detail}</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        </section>
                                    )}

                                    {/* Performance Section */}
                                    <section>
                                        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-muted-ink">
                                            <TrendingUp className="h-4 w-4" aria-hidden="true" /> Recent Performance
                                        </h3>
                                        {chartData.length > 0 ? (
                                            <div className="h-48 text-brand">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <LineChart data={chartData}>
                                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--muted-ink)' }} />
                                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--muted-ink)' }} />
                                                        <Tooltip
                                                            contentStyle={{ borderRadius: '12px', border: '1px solid var(--border-subtle)', background: 'var(--surface)', color: 'var(--foreground)' }}
                                                        />
                                                        <Line type="monotone" dataKey="score" stroke="currentColor" strokeWidth={3} dot={{ r: 4, fill: 'currentColor' }} activeDot={{ r: 6 }} />
                                                    </LineChart>
                                                </ResponsiveContainer>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-muted-ink">No test attempts recorded yet.</p>
                                        )}
                                    </section>

                                    {stats && <ParentWeeklyTrend scoreTrend={stats.weeklyScoreTrend} timeTrend={stats.weeklyTimeTrend} />}

                                    {/* Strengths & risks */}
                                    {stats && (stats.strengths.length > 0 || stats.risks.length > 0) && (
                                        <section>
                                            <h3 className="mb-3 text-sm font-bold text-muted-ink">Strengths &amp; risks</h3>
                                            <ul className="flex flex-wrap gap-2">
                                                {stats.strengths.map((topic) => (
                                                    <li key={`s-${topic}`} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                                                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {topic}
                                                    </li>
                                                ))}
                                                {stats.risks.map((topic) => (
                                                    <li key={`r-${topic}`} className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-sm font-bold text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
                                                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> {topic}
                                                    </li>
                                                ))}
                                            </ul>
                                        </section>
                                    )}

                                    {/* Teacher comments */}
                                    {stats && stats.teacherComments.length > 0 && (
                                        <section>
                                            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-muted-ink">
                                                <MessageSquare className="h-4 w-4" aria-hidden="true" /> Teacher comments
                                            </h3>
                                            <ul className="divide-y divide-border-subtle">
                                                {stats.teacherComments.slice(0, 3).map((c) => (
                                                    <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                                                        <p className="text-sm font-bold text-foreground">{c.title}</p>
                                                        <p className="mt-1 text-sm text-muted-ink">{c.comment}</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        </section>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Link Modal */}
            {isLinkModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="link-student-title">
                    <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/50" onClick={() => setIsLinkModalOpen(false)} />
                    <div className="relative w-full max-w-md rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
                        <div className="mb-4 flex items-center justify-between gap-4">
                            <h2 id="link-student-title" className="font-display text-2xl font-semibold text-foreground">Link Student</h2>
                            <button
                                type="button"
                                onClick={() => setIsLinkModalOpen(false)}
                                aria-label="Close"
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>
                        <form onSubmit={handleLinkStudent}>
                            <p className="mb-6 text-sm text-muted-ink">Enter the registered email of your child to establish a link. They must already have a student account.</p>
                            <label htmlFor="link-student-email" className="mb-2 block text-sm font-bold text-foreground">Student Email Address</label>
                            <input
                                id="link-student-email"
                                required
                                type="email"
                                value={studentEmail}
                                onChange={(e) => setStudentEmail(e.target.value)}
                                placeholder="child@example.com"
                                className="app-field mb-6"
                            />
                            <button type="submit" className="app-primary w-full">
                                Link Account
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
}
