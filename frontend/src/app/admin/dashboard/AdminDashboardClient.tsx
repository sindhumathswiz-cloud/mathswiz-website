'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
    Plus,
    CheckCircle2,
    AlertCircle,
    XCircle,
    ExternalLink,
    ArrowRight,
    ArrowUpRight,
    BookOpen,
    UserCheck,
    Loader2,
    Upload,
    Search,
    RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { signIn, useSession } from 'next-auth/react';

import { PlatformOverview } from "@/components/admin/PlatformOverview";
import AdminEngagementTrends from "@/components/analytics/AdminEngagementTrends";
import AdminConversionFunnel from "@/components/analytics/AdminConversionFunnel";
import { UserDirectoryTable } from "@/components/admin/UserDirectoryTable";
import { QuestionBankStudio } from "@/components/admin/QuestionBankStudio";
import QuestionBankStats from "@/components/admin/QuestionBankStats";
import { TestEngineCreator } from "@/components/admin/TestEngineCreator";
import { LeadCRM } from "@/components/admin/LeadCRM";
import { ReportsExport } from "@/components/admin/ReportsExport";
import { AdminReportingPanel } from "@/components/admin/AdminReportingPanel";
import { SystemFeatures } from "@/components/admin/SystemFeatures";
import { FeeManagement } from "@/components/admin/FeeManagement";
import { FeeStructureGenerator } from "@/components/admin/FeeStructureGenerator";

import { QuestionReviewQueue } from "@/components/admin/QuestionReviewQueue";
import { LiveClassCalendar } from "@/components/admin/LiveClassCalendar";
interface AdminDashboardClientProps {
    stats: {
        totalUsers: number;
        totalBatches: number;
        activeSessions: number;
        revenue: number;
        questionBank?: { total: number; approved: number; pending: number; draft: number; public: number; teacherPrivate: number; pendingTeacherReview: number };
        userDirectory?: { totalStudents: number; activeEnrolled: number; suspended: number };
        testEngine?: { total: number; published: number };
    };
    users: any[];
    leads: any[];
    coupons: any[];
    banners: any[];
    notifications: any[];
    sitePages: any[];
    payments: any[];
    pendingReviewQuestions?: any[];
    batches?: AdminBatch[];
}

interface AdminBatch {
    id: string;
    name: string;
    code?: string;
    microsoftTeamId?: string | null;
    teamChatUrl?: string | null;
    oneNoteUrl?: string | null;
    teacher?: { firstName?: string | null; lastName?: string | null } | null;
    enrollments?: { status: string; student: { id: string; firstName?: string | null; lastName?: string | null; email?: string | null; subscription?: string | null } }[];
}

interface TeamsSyncReport { team: string; members: number; imported: number; skipped: string[] }

function TeamsSyncSummary({ report }: { report: TeamsSyncReport[] | null }) {
    if (!report) return null;
    return (
        <div role="status" className="rounded-2xl border border-border-subtle bg-surface-muted p-5 text-sm text-foreground">
            <p className="font-bold">Last Teams sync</p>
            {report.length === 0 ? (
                <p className="mt-1">No teams were found for this Microsoft account. It must be a member or owner of each class team.</p>
            ) : (
                <ul className="mt-2 space-y-2">
                    {report.map((t) => (
                        <li key={t.team}>
                            <span className="font-semibold">{t.team}</span>: {t.imported} of {t.members} students imported
                            {t.skipped.length > 0 && (
                                <ul className="mt-1 list-disc pl-5 text-muted-ink">
                                    {t.skipped.map((reason) => <li key={reason}>{reason}</li>)}
                                </ul>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function BatchesPanel({ batches }: { batches: AdminBatch[] }) {
    return (
        <div className="space-y-4">
            {batches.length === 0 && <p className="dashboard-empty">No batches yet. Sync Microsoft Teams to import your class teams.</p>}
            {batches.map((b) => {
                const students = b.enrollments ?? [];
                const teacher = [b.teacher?.firstName, b.teacher?.lastName].filter(Boolean).join(' ');
                return (
                    <details key={b.id} className="group rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)]">
                        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                            <div>
                                <p className="font-display text-lg font-semibold text-foreground">{b.name}</p>
                                <p className="text-sm text-muted-ink">
                                    {students.length} {students.length === 1 ? 'student' : 'students'}
                                    {teacher ? `, taught by ${teacher}` : ''}
                                    {b.microsoftTeamId ? ', linked to Microsoft Teams' : ', not linked to Teams'}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                                {b.teamChatUrl && <a href={b.teamChatUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-xl px-3 text-brand transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Open in Teams</a>}
                                {b.oneNoteUrl && <a href={b.oneNoteUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-xl px-3 text-brand transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Class notebook</a>}
                                <span className="inline-flex min-h-10 items-center rounded-xl border border-border-subtle px-3 text-foreground group-open:hidden">Show students</span>
                                <span className="hidden min-h-10 items-center rounded-xl border border-border-subtle px-3 text-foreground group-open:inline-flex">Hide students</span>
                            </div>
                        </summary>
                        {students.length === 0 ? (
                            <p className="mt-4 text-sm text-muted-ink">No students enrolled yet.</p>
                        ) : (
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-border-subtle text-muted-ink">
                                        <tr><th scope="col" className="py-2 pr-4 font-bold">Student</th><th scope="col" className="py-2 pr-4 font-bold">Email</th><th scope="col" className="py-2 pr-4 font-bold">Plan</th><th scope="col" className="py-2 font-bold">Enrolment</th></tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle">
                                        {students.map(({ student, status }) => (
                                            <tr key={student.id}>
                                                <td className="py-2.5 pr-4 font-bold text-foreground">{[student.firstName, student.lastName].filter(Boolean).join(' ') || 'Unnamed'}</td>
                                                <td className="py-2.5 pr-4 text-muted-ink">{student.email || 'None'}</td>
                                                <td className="py-2.5 pr-4">{student.subscription === 'PREMIUM' ? 'Premium' : 'Free'}</td>
                                                <td className="py-2.5">{status.charAt(0) + status.slice(1).toLowerCase()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </details>
                );
            })}
        </div>
    );
}

export default function AdminDashboardClient({ 
    stats, 
    users, 
    leads: initialLeads,
    coupons,
    banners,
    notifications,
    sitePages,
    payments,
    pendingReviewQuestions = [],
    batches = []
}: AdminDashboardClientProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const leads = initialLeads;
    type AdminTab = 'Platform Overview' | 'Batches' | 'Live Classes' | 'User Directory' | 'Approvals' | 'Lead CRM' | 'Test & Exam Engine' | 'Reports & Export' | 'System Features' | 'Fee Management' | 'Question Bank';
    const searchParams = useSearchParams();
    const [activeTab, setActiveTab] = useState<AdminTab>('Platform Overview');

    // The sidebar drives navigation between dashboard sections via ?tab=,
    // since it's the single merged nav for the admin area (no in-page tab strip).
    useEffect(() => {
        const tabParam = searchParams.get('tab') as AdminTab | null;
        setActiveTab(tabParam || 'Platform Overview');
    }, [searchParams]);

    // Microsoft Teams: import students and batches, and pull class times and recordings.
    // Runs quietly once when the dashboard opens with a Microsoft sign-in, and on demand.
    const router = useRouter();
    const { data: session } = useSession();
    const microsoftConnected = !!session?.accessToken;
    const [isSyncingTeams, setIsSyncingTeams] = useState(false);
    const [teamsReport, setTeamsReport] = useState<TeamsSyncReport[] | null>(null);
    const hasAutoSyncedTeams = React.useRef(false);

    const syncTeams = useCallback(async (silent: boolean) => {
        if (!silent) setIsSyncingTeams(true);
        const toastId = silent ? undefined : toast.loading('Importing students, batches and classes from Microsoft Teams...');
        try {
            const res = await fetch('/api/admin/teams/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ autoDiscovery: true }),
            });
            const data = await res.json().catch(() => ({}));
            if (data.reconnect && !silent) {
                // The Microsoft sign-in has expired: renew it, then the sync can run.
                toast.loading('Your Microsoft connection expired. Taking you to Microsoft to reconnect...', { id: toastId });
                await signIn('azure-ad', { callbackUrl: window.location.href });
                return;
            }
            if (!res.ok) throw new Error(data.error || 'The Teams sync failed.');
            if (Array.isArray(data.teams)) setTeamsReport(data.teams);
            if (!silent) toast.success(data.message || 'Teams sync finished.', { id: toastId, duration: 6000 });
            router.refresh();
        } catch (error: any) {
            if (!silent) toast.error(error.message, { id: toastId });
        } finally {
            if (!silent) setIsSyncingTeams(false);
        }
    }, [router]);

    useEffect(() => {
        if (microsoftConnected && !hasAutoSyncedTeams.current) {
            hasAutoSyncedTeams.current = true;
            const timer = setTimeout(() => syncTeams(true), 1000);
            return () => clearTimeout(timer);
        }
    }, [microsoftConnected, syncTeams]);

    const teamsSyncButton = microsoftConnected ? (
        <button
            type="button"
            onClick={() => syncTeams(false)}
            disabled={isSyncingTeams}
            className="app-secondary"
        >
            <RefreshCw className={`h-4 w-4 ${isSyncingTeams ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            {isSyncingTeams ? 'Syncing Teams...' : 'Sync MS Teams'}
        </button>
    ) : (
        <button
            type="button"
            onClick={() => signIn('azure-ad', { callbackUrl: window.location.href })}
            className="app-secondary"
        >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Connect Microsoft Teams to sync
        </button>
    );

    const [isCreateBatchOpen, setIsCreateBatchOpen] = useState(false);
    const [newBatch, setNewBatch] = useState({ name: '', code: '', teacherId: '', class: 'Class 12', startDate: '' });

    const [questionBankStats, setQuestionBankStats] = useState(stats.questionBank);

    const handleQuestionStatsChange = useCallback((apiStats: any) => {
        if (!apiStats) return;
        setQuestionBankStats(prev => ({
            total: apiStats.total ?? prev?.total ?? 0,
            approved: apiStats.approved ?? prev?.approved ?? 0,
            pending: apiStats.pending ?? prev?.pending ?? 0,
            draft: apiStats.draft ?? prev?.draft ?? 0,
            public: prev?.public ?? 0,
            teacherPrivate: prev?.teacherPrivate ?? 0,
            pendingTeacherReview: prev?.pendingTeacherReview ?? 0,
        }));
    }, []);

    const [pendingApprovals, setPendingApprovals] = useState<any[]>([]);
    const [approvalsLoading, setApprovalsLoading] = useState(true);
    const [processingApproval, setProcessingApproval] = useState<string | null>(null);

    useEffect(() => {
        fetchPendingApprovals();
    }, []);

    const fetchPendingApprovals = async () => {
        try {
            const res = await fetch('/api/admin/users/pending');
            const data = await res.json();
            if (data.users) setPendingApprovals(data.users);
        } catch (e) {
            console.error('Failed to fetch pending approvals');
        } finally {
            setApprovalsLoading(false);
        }
    };

    const handleApproval = async (userId: string, status: 'APPROVED' | 'BLOCKED') => {
        setProcessingApproval(userId);
        try {
            const res = await fetch('/api/admin/users/pending', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, status }),
            });
            const data = await res.json();
            if (data.success) {
                toast.success(status === 'APPROVED' ? 'User approved' : 'User rejected');
                fetchPendingApprovals();
            } else {
                toast.error('Action failed');
            }
        } catch (e) {
            toast.error('Network error');
        } finally {
            setProcessingApproval(null);
        }
    };

    const roleBadge = (role: string) =>
        role === 'TEACHER' ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
        : role === 'PARENT' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
        : 'bg-surface-muted text-foreground';

    const ApprovalsTab = () => (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-ink">Review and approve pending user registrations</p>
                <Link href="/admin/approvals" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-bold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                    View Full Page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
            </div>

            {approvalsLoading ? (
                <div className="divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-surface" aria-busy="true" aria-label="Loading pending approvals">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="flex items-center gap-4 px-5 py-4">
                            <div className="h-10 w-10 rounded-full bg-surface-muted" />
                            <div className="h-4 w-48 rounded bg-surface-muted" />
                        </div>
                    ))}
                </div>
            ) : pendingApprovals.length === 0 ? (
                <div className="dashboard-empty">
                    <UserCheck className="mx-auto mb-3 h-10 w-10 text-slate-400" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-foreground">No pending approvals</h3>
                    <p className="mt-1">All user accounts have been reviewed</p>
                </div>
            ) : (
                <ul className="divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                    {pendingApprovals.map((user: any) => (
                        <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                            <div className="flex min-w-0 items-center gap-4">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted font-display text-base font-semibold text-foreground" aria-hidden="true">
                                    {(user.firstName || user.email || '?')[0].toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="truncate font-bold text-foreground">
                                        {user.firstName && user.lastName
                                            ? `${user.firstName} ${user.lastName}`
                                            : user.email || 'Unnamed User'}
                                    </h3>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-sm text-muted-ink">
                                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${roleBadge(user.role)}`}>
                                            {user.role}
                                        </span>
                                        {user.mobileNumber && <span className="tabular-nums">{user.mobileNumber}</span>}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleApproval(user.id, 'APPROVED')}
                                    disabled={processingApproval === user.id}
                                    className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] bg-emerald-700 px-4 text-sm font-bold text-white transition-[background-color] duration-[var(--dur-micro)] hover:bg-emerald-800 active:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                                >
                                    {processingApproval === user.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                    ) : (
                                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    )}
                                    Approve
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleApproval(user.id, 'BLOCKED')}
                                    disabled={processingApproval === user.id}
                                    className="app-secondary min-h-10 text-rose-700 hover:text-rose-800 dark:text-rose-300"
                                >
                                    <XCircle className="h-4 w-4" aria-hidden="true" />
                                    Reject
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );

    /** A figure and its label in tabular numerals. One row of these replaces the old tiles with icons in coins. */
    const SummaryTile = ({ title, value, detail }: { title: string; value: React.ReactNode; detail?: string }) => (
        <div className="min-w-0 px-5 py-4">
            <dt className="text-sm font-bold text-muted-ink">{title}</dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-2xl font-semibold tabular-nums text-foreground">{value ?? 0}</span>
                {detail && <span className="text-sm text-muted-ink">{detail}</span>}
            </dd>
        </div>
    );

    const figuresPanel = 'grid divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] sm:divide-x sm:divide-y-0';

    const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

    // Tabs whose own component carries its title get the page heading for screen readers only.
    const headings: Partial<Record<AdminTab, string>> = {
        'Platform Overview': 'Today across Mathswiz',
        'Batches': 'Batches',
        'Approvals': 'Account Approvals',
        'User Directory': 'User Directory',
    };
    const visibleHeading = headings[activeTab];
    const showCreateBatch = activeTab === 'Platform Overview' || activeTab === 'Batches';

    const pendingQuestions = questionBankStats?.pending ?? 0;
    const teacherQuestions = questionBankStats?.pendingTeacherReview || 0;

    const queueRow = 'flex w-full min-h-14 items-center justify-between gap-4 px-5 py-4 text-left transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus';

    return (
        <div className="min-h-full pb-12">
            <div className="mx-auto max-w-[1400px] px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
                <header className={`mb-6 flex flex-wrap items-end justify-between gap-4 ${visibleHeading ? 'border-b-2 border-foreground pb-6' : ''}`}>
                    {visibleHeading ? (
                        <div className="min-w-0">
                            {activeTab === 'Platform Overview' && <p className="text-sm font-bold text-muted-ink">{today}</p>}
                            <h1 className="font-display text-3xl font-semibold text-foreground">{visibleHeading}</h1>
                        </div>
                    ) : (
                        <h1 className="sr-only">{activeTab}</h1>
                    )}
                    {showCreateBatch && (
                        <button type="button" onClick={() => setIsCreateBatchOpen(true)} className="app-primary">
                            <Plus className="h-4 w-4" aria-hidden="true" /> Create Batch
                        </button>
                    )}
                </header>

                <div>
                    {/* Platform Overview Tab: the figures, then what is waiting on the admin, then where to go */}
                    {activeTab === 'Platform Overview' && (
                        <div className="space-y-6">
                            <dl className={`${figuresPanel} sm:grid-cols-2 xl:grid-cols-4`}>
                                <SummaryTile title="Users" value={stats.totalUsers} detail="registered accounts" />
                                <SummaryTile title="Active batches" value={stats.totalBatches} detail="teaching groups" />
                                <SummaryTile title="Active today" value={stats.activeSessions} detail="last 24 hours" />
                                <SummaryTile title="Revenue" value={`₹${stats.revenue.toLocaleString('en-IN')}`} detail="paid records" />
                            </dl>

                            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                                <section aria-labelledby="needs-you" className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                                    <div className="border-b border-border-subtle px-5 py-4">
                                        <h2 id="needs-you" className="font-display text-xl font-semibold text-foreground">Your priorities</h2>
                                        <p className="text-sm text-muted-ink">Start with the items that need attention, then move into detailed platform operations.</p>
                                    </div>
                                    <ul className="divide-y divide-border-subtle">
                                        <li>
                                            <button type="button" onClick={() => setActiveTab('Approvals')} className={queueRow}>
                                                <span className="min-w-0">
                                                    <span className="block font-bold text-foreground"><span className="tabular-nums">{pendingApprovals.length}</span> account approvals</span>
                                                    <span className="block text-sm text-muted-ink">{pendingApprovals.length ? 'Review new users before they can enter protected workspaces.' : 'All account requests have been reviewed.'}</span>
                                                </span>
                                                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-brand">Review approvals <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={() => setActiveTab('Question Bank')} className={queueRow}>
                                                <span className="min-w-0">
                                                    <span className="block font-bold text-foreground"><span className="tabular-nums">{pendingQuestions}</span> questions awaiting review</span>
                                                    <span className="block text-sm text-muted-ink">Keep the shared question bank accurate and classroom-ready.</span>
                                                </span>
                                                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-brand">Open question bank <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={() => window.location.href = '/admin/question-bank'} className={queueRow}>
                                                <span className="min-w-0">
                                                    <span className="block font-bold text-foreground">Question Review</span>
                                                    <span className="block text-sm text-muted-ink"><span className="tabular-nums">{teacherQuestions}</span> teacher questions awaiting your approval.</span>
                                                </span>
                                                <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden="true" />
                                            </button>
                                        </li>
                                    </ul>
                                </section>

                                <section aria-labelledby="shortcuts" className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                                    <div className="border-b border-border-subtle px-5 py-4">
                                        <h2 id="shortcuts" className="font-display text-xl font-semibold text-foreground">Quick actions</h2>
                                    </div>
                                    <ul className="divide-y divide-border-subtle">
                                        <li>
                                            <button type="button" onClick={() => window.location.href = '/admin/ingestion'} className={queueRow}>
                                                <span className="flex min-w-0 items-center gap-3">
                                                    <Upload className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                                                    <span className="min-w-0">
                                                        <span className="block font-bold text-foreground">Ingestion Hub</span>
                                                        <span className="block text-sm text-muted-ink">PDF, Images, URLs, and Excel.</span>
                                                    </span>
                                                </span>
                                                <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden="true" />
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={() => setActiveTab('Question Bank')} className={queueRow}>
                                                <span className="flex min-w-0 items-start gap-3">
                                                    <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                                                    <span className="min-w-0">
                                                        <span className="block font-bold text-foreground">Question Bank</span>
                                                        <span className="block text-sm text-muted-ink"><span className="tabular-nums">{questionBankStats?.total || 0}</span> questions in the repository.</span>
                                                        <span className="mt-1 block text-sm tabular-nums text-muted-ink">
                                                            {questionBankStats?.approved || 0} Approved, {questionBankStats?.pending || 0} Pending, {questionBankStats?.draft || 0} Drafts, {questionBankStats?.public || 0} Public
                                                        </span>
                                                    </span>
                                                </span>
                                                <ArrowRight className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden="true" />
                                            </button>
                                        </li>
                                        <li>
                                            <button type="button" onClick={() => setIsCreateBatchOpen(true)} className={queueRow}>
                                                <span className="flex min-w-0 items-center gap-3">
                                                    <Plus className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                                                    <span className="block font-bold text-foreground">Create a batch</span>
                                                </span>
                                                <ArrowRight className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden="true" />
                                            </button>
                                        </li>
                                    </ul>
                                </section>
                            </div>

                            <PlatformOverview
                                totalPending={users.filter(u => u.accountStatus === 'PENDING').length}
                                onActionNow={() => setActiveTab('User Directory')}
                            />
                        </div>
                    )}

                    {/* Batches: every batch and its students, including those imported from Teams */}
                    {activeTab === 'Batches' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-sm text-muted-ink"><span className="tabular-nums">{batches.length}</span> batches. Class teams in Microsoft Teams become batches when you sync.</p>
                                {teamsSyncButton}
                            </div>
                            <TeamsSyncSummary report={teamsReport} />
                            <BatchesPanel batches={batches} />
                        </div>
                    )}

                    {/* Live Classes: the Teams calendar, recordings and scheduling */}
                    {activeTab === 'Live Classes' && (
                        <div>
                            <LiveClassCalendar batches={batches} />
                        </div>
                    )}

                    {/* User Directory Tab */}
                    {activeTab === 'User Directory' && (
                        <div className="space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="max-w-2xl text-sm text-muted-ink">Students and batches in your Microsoft Teams classes are imported and approved as Premium automatically.</p>
                                {teamsSyncButton}
                            </div>
                            <TeamsSyncSummary report={teamsReport} />
                            <dl className={`${figuresPanel} sm:grid-cols-3`}>
                                <SummaryTile title="Total Students" value={stats.userDirectory?.totalStudents} />
                                <SummaryTile title="Active Subscriptions" value={stats.userDirectory?.activeEnrolled} detail="Enrolled in batches" />
                                <SummaryTile title="Suspended" value={stats.userDirectory?.suspended} />
                            </dl>
                            <div className="relative max-w-md">
                                <label htmlFor="user-directory-search" className="sr-only">Search users</label>
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" aria-hidden="true" />
                                <input
                                    id="user-directory-search"
                                    type="search"
                                    placeholder="Search by name, email or mobile..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="app-field pl-10"
                                />
                            </div>
                            <div className="min-w-0">
                                <UserDirectoryTable
                                    users={users}
                                    searchQuery={searchQuery}
                                    onSearchChange={setSearchQuery}
                                />
                            </div>
                        </div>
                    )}

                    {/* Test Engine Tab */}
                    {activeTab === 'Test & Exam Engine' && (
                        <div className="space-y-6">
                            <dl className={`${figuresPanel} sm:grid-cols-2`}>
                                <SummaryTile title="Total Exams Created" value={stats.testEngine?.total} />
                                <SummaryTile title="Live & Published" value={stats.testEngine?.published} />
                            </dl>
                            <TestEngineCreator />
                        </div>
                    )}

                    {/* CRM & Features Tabs */}
                    {activeTab === 'Lead CRM' && <div><LeadCRM leads={leads} /></div>}
                    {activeTab === 'Reports & Export' && (
                        <div className="space-y-10">
                            <AdminEngagementTrends />
                            <AdminConversionFunnel />
                            <ReportsExport stats={stats} users={users} leads={leads} payments={payments} />
                            <AdminReportingPanel />
                        </div>
                    )}
                    {activeTab === 'Approvals' && <ApprovalsTab />}
                    {activeTab === 'System Features' && (
                        <div>
                            <SystemFeatures coupons={coupons} banners={banners} notifications={notifications} />
                        </div>
                    )}

                    {/* Question analytics */}
                    {activeTab === 'Question Bank' && (
                        <div className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
                            <QuestionBankStats onStatsChange={handleQuestionStatsChange} />
                        </div>
                    )}
                    {activeTab === 'Fee Management' && (
                        <div className="space-y-12">
                            <FeeStructureGenerator />
                            <FeeManagement payments={payments} />
                        </div>
                    )}
                </div>
            </div>

            {/* Drawer: Create Batch */}
            {isCreateBatchOpen && (
                <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="create-batch-title">
                    <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/50" onClick={() => setIsCreateBatchOpen(false)} />
                    <div className="absolute bottom-0 right-0 top-0 flex w-full max-w-md flex-col border-l border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                        <div className="flex items-center justify-between gap-4 border-b border-border-subtle px-6 py-5">
                            <div>
                                <h3 id="create-batch-title" className="font-display text-xl font-semibold text-foreground">Create New Batch</h3>
                                <p className="mt-0.5 text-sm text-muted-ink">Institutional Operations</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCreateBatchOpen(false)}
                                aria-label="Close"
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                            >
                                <XCircle className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-5 overflow-y-auto p-6">
                            <div className="space-y-1.5">
                                <label htmlFor="batch-name" className="text-sm font-bold text-foreground">Batch Name</label>
                                <input
                                    id="batch-name"
                                    type="text"
                                    placeholder="e.g., Target JEE 2026 Morning"
                                    value={newBatch.name}
                                    onChange={e => setNewBatch({ ...newBatch, name: e.target.value })}
                                    className="app-field"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="batch-code" className="text-sm font-bold text-foreground">Unique Batch Code</label>
                                <input
                                    id="batch-code"
                                    type="text"
                                    placeholder="e.g., JEE26M"
                                    value={newBatch.code}
                                    onChange={e => setNewBatch({ ...newBatch, code: e.target.value.toUpperCase() })}
                                    className="app-field"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label htmlFor="batch-class" className="text-sm font-bold text-foreground">Class / Segment</label>
                                    <select
                                        id="batch-class"
                                        value={newBatch.class}
                                        onChange={e => setNewBatch({ ...newBatch, class: e.target.value })}
                                        className="app-field"
                                    >
                                        <option>Class 12</option>
                                        <option>Class 11</option>
                                        <option>Repeaters</option>
                                        <option>NDA Entrance</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label htmlFor="batch-start" className="text-sm font-bold text-foreground">Start Date</label>
                                    <input
                                        id="batch-start"
                                        type="date"
                                        value={newBatch.startDate}
                                        onChange={e => setNewBatch({ ...newBatch, startDate: e.target.value })}
                                        className="app-field"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="batch-teacher" className="text-sm font-bold text-foreground">Assigned Teacher</label>
                                <select
                                    id="batch-teacher"
                                    value={newBatch.teacherId}
                                    onChange={e => setNewBatch({ ...newBatch, teacherId: e.target.value })}
                                    className="app-field"
                                >
                                    <option value="">Select a Teacher</option>
                                    {users.filter(u => u.role === 'TEACHER').map(teacher => (
                                        <option key={teacher.id} value={teacher.id}>{teacher.firstName} {teacher.lastName}</option>
                                    ))}
                                </select>
                            </div>

                            <p className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                Batch codes are used by students to request enrollment. Make sure the code is easy to remember yet unique to this session.
                            </p>
                        </div>

                        <div className="flex gap-3 border-t border-border-subtle p-6">
                            <button
                                type="button"
                                onClick={() => setIsCreateBatchOpen(false)}
                                className="app-secondary flex-1"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!newBatch.name || !newBatch.code || !newBatch.teacherId) {
                                        toast.error("Please fill in all required fields");
                                        return;
                                    }
                                    try {
                                        const res = await fetch('/api/admin/batches', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(newBatch)
                                        });
                                        const data = await res.json();
                                        if (res.ok) {
                                            toast.success("Batch created successfully!");
                                            setIsCreateBatchOpen(false);
                                            setNewBatch({ name: '', code: '', teacherId: '', class: 'Class 12', startDate: '' });
                                            // Optional: trigger refresh
                                            window.location.reload();
                                        } else {
                                            toast.error(data.error || "Failed to create batch");
                                        }
                                    } catch (err) {
                                        toast.error("An error occurred");
                                    }
                                }}
                                className="app-primary flex-1"
                            >
                                Launch Batch
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
