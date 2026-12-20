'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { 
    Users, 
    LayoutDashboard, 
    TrendingUp, 
    DollarSign, 
    Activity, 
    Bell, 
    Search, 
    Filter, 
    Plus, 
    Download, 
    CheckCircle2, 
    Clock,
    AlertCircle,
    XCircle,
    Copy,
    ExternalLink,
    ArrowUpRight,
    ArrowDownRight,
    MoreHorizontal,
    Lock,
    Eye,
    BookOpen,
    Zap,
    UserCheck,
    Loader2,
    FileText,
    Upload,
    Globe,
    FileSpreadsheet,
    Image,
    Youtube,
    FolderOpen,
    Sparkles,
    RefreshCw,
    LogOut
} from 'lucide-react';
import { 
    LineChart, 
    Line, 
    AreaChart, 
    Area, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer,
    BarChart,
    Bar,
    Cell
} from 'recharts';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useTheme } from 'next-themes';
import { signIn, signOut, useSession } from 'next-auth/react';

import { PlatformOverview } from "@/components/admin/PlatformOverview";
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
import { TodayDashboard } from "@/components/dashboard/TodayDashboard";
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
        <div role="status" className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-sm text-gray-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
            <p className="font-bold">Last Teams sync</p>
            {report.length === 0 ? (
                <p className="mt-1">No teams were found for this Microsoft account. It must be a member or owner of each class team.</p>
            ) : (
                <ul className="mt-2 space-y-2">
                    {report.map((t) => (
                        <li key={t.team}>
                            <span className="font-semibold">{t.team}</span>: {t.imported} of {t.members} students imported
                            {t.skipped.length > 0 && (
                                <ul className="mt-1 list-disc pl-5 text-gray-600 dark:text-slate-400">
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
            {batches.length === 0 && <p className="text-gray-500">No batches yet. Sync Microsoft Teams to import your class teams.</p>}
            {batches.map((b) => {
                const students = b.enrollments ?? [];
                const teacher = [b.teacher?.firstName, b.teacher?.lastName].filter(Boolean).join(' ');
                return (
                    <details key={b.id} className="group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-surface">
                        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
                            <div>
                                <p className="text-lg font-bold text-gray-900 dark:text-white">{b.name}</p>
                                <p className="text-sm text-gray-500 dark:text-slate-400">
                                    {students.length} {students.length === 1 ? 'student' : 'students'}
                                    {teacher ? `, taught by ${teacher}` : ''}
                                    {b.microsoftTeamId ? ', linked to Microsoft Teams' : ', not linked to Teams'}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2 text-sm font-semibold">
                                {b.teamChatUrl && <a href={b.teamChatUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-indigo-50 px-3 py-1.5 text-indigo-700 hover:bg-indigo-100 dark:bg-white/10 dark:text-indigo-200">Open in Teams</a>}
                                {b.oneNoteUrl && <a href={b.oneNoteUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-indigo-50 px-3 py-1.5 text-indigo-700 hover:bg-indigo-100 dark:bg-white/10 dark:text-indigo-200">Class notebook</a>}
                                <span className="rounded-lg bg-gray-50 px-3 py-1.5 text-gray-600 group-open:hidden dark:bg-white/5 dark:text-slate-300">Show students</span>
                                <span className="hidden rounded-lg bg-gray-50 px-3 py-1.5 text-gray-600 group-open:inline dark:bg-white/5 dark:text-slate-300">Hide students</span>
                            </div>
                        </summary>
                        {students.length === 0 ? (
                            <p className="mt-4 text-sm text-gray-500">No students enrolled yet.</p>
                        ) : (
                            <div className="mt-4 overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="text-gray-500 dark:text-slate-400">
                                        <tr><th className="py-2 pr-4 font-semibold">Student</th><th className="py-2 pr-4 font-semibold">Email</th><th className="py-2 pr-4 font-semibold">Plan</th><th className="py-2 font-semibold">Enrolment</th></tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                                        {students.map(({ student, status }) => (
                                            <tr key={student.id}>
                                                <td className="py-2 pr-4 font-medium text-gray-900 dark:text-white">{[student.firstName, student.lastName].filter(Boolean).join(' ') || 'Unnamed'}</td>
                                                <td className="py-2 pr-4 text-gray-600 dark:text-slate-300">{student.email || 'None'}</td>
                                                <td className="py-2 pr-4">{student.subscription === 'PREMIUM' ? 'Premium' : 'Free'}</td>
                                                <td className="py-2">{status.charAt(0) + status.slice(1).toLowerCase()}</td>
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
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        setMounted(true);
    }, []);

    const handleSignOut = async () => {
        setIsSigningOut(true);
        await signOut({ callbackUrl: '/login' });
    };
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
            className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-white/10 dark:text-indigo-200"
        >
            <RefreshCw className={`h-4 w-4 ${isSyncingTeams ? 'animate-spin' : ''}`} />
            {isSyncingTeams ? 'Syncing Teams...' : 'Sync MS Teams'}
        </button>
    ) : (
        <button
            type="button"
            onClick={() => signIn('azure-ad', { callbackUrl: window.location.href })}
            className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-white/10 dark:text-indigo-200"
        >
            <RefreshCw className="h-4 w-4" />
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

    const ApprovalsTab = () => (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Account Approvals</h2>
                    <p className="text-sm text-gray-500 mt-1">Review and approve pending user registrations</p>
                </div>
                <Link href="/admin/approvals" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1">
                    View Full Page <ExternalLink className="w-3 h-3" />
                </Link>
            </div>

            {approvalsLoading ? (
                <div className="flex items-center justify-center p-12">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
                </div>
            ) : pendingApprovals.length === 0 ? (
                <div className="bg-white p-12 rounded-xl border text-center">
                    <UserCheck className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-slate-700">No pending approvals</h3>
                    <p className="text-slate-500 mt-1">All user accounts have been reviewed</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {pendingApprovals.map((user: any) => (
                        <div key={user.id} className="bg-white p-6 rounded-xl border shadow-sm">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                                        <span className="text-lg font-bold text-indigo-600">
                                            {(user.firstName || user.email || '?')[0].toUpperCase()}
                                        </span>
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-slate-900">
                                            {user.firstName && user.lastName
                                                ? `${user.firstName} ${user.lastName}`
                                                : user.email || 'Unnamed User'}
                                        </h3>
                                        <div className="flex items-center gap-3 text-sm text-slate-500 mt-1">
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                                user.role === 'TEACHER' ? 'bg-purple-100 text-purple-700' :
                                                user.role === 'PARENT' ? 'bg-amber-100 text-amber-700' :
                                                'bg-blue-100 text-blue-700'
                                            }`}>
                                                {user.role}
                                            </span>
                                            {user.mobileNumber && <span>{user.mobileNumber}</span>}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleApproval(user.id, 'APPROVED')}
                                        disabled={processingApproval === user.id}
                                        className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
                                    >
                                        {processingApproval === user.id ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <CheckCircle2 className="w-4 h-4" />
                                        )}
                                        Approve
                                    </button>
                                    <button
                                        onClick={() => handleApproval(user.id, 'BLOCKED')}
                                        disabled={processingApproval === user.id}
                                        className="flex items-center gap-2 bg-rose-600 text-white px-4 py-2 rounded-lg hover:bg-rose-700 transition-colors disabled:opacity-50"
                                    >
                                        <XCircle className="w-4 h-4" />
                                        Reject
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    const SummaryTile = ({ title, value, icon: Icon, color, bg, detail }: any) => (
        <div className={`bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4 transition-all hover:shadow-md`}>
            <div className={`p-2.5 ${bg} ${color} rounded-lg`}>
                <Icon className="w-5 h-5" />
            </div>
            <div>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{title}</p>
                <div className="flex items-baseline gap-2">
                    <h4 className="text-xl font-black text-gray-900 tracking-tight">{value}</h4>
                    {detail && <span className="text-[10px] font-bold text-gray-400">{detail}</span>}
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-background pb-12">
            {/* Top Navigation */}
            <div className="bg-white dark:bg-surface border-b border-gray-200 dark:border-white/10 sticky top-0 z-30">
                <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <div className="hidden md:flex items-center bg-gray-100 dark:bg-white/5 rounded-xl px-4 py-2 w-96 border border-gray-200 dark:border-white/10 focus-within:ring-2 focus-within:ring-indigo-500 transition-all">
                            <Search className="w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search by name, email or mobile..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-transparent border-none outline-none ml-3 text-sm w-full font-medium text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500"
                            />
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setIsCreateBatchOpen(true)}
                            className="hidden lg:flex items-center gap-2 bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-brand dark:to-brand-violet hover:brightness-105 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-md shadow-indigo-100 dark:shadow-none"
                        >
                            <Plus className="w-4 h-4" /> Create Batch
                        </button>
                        <button className="p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full relative transition-colors">
                            <Bell className="w-5 h-5" />
                            <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 border-2 border-white dark:border-surface rounded-full"></span>
                        </button>
                        <button
                            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                            className="p-2 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                        >
                            <Zap className={`w-5 h-5 ${(mounted && theme === 'dark') ? 'text-accent-warm fill-accent-warm' : ''}`} />
                        </button>
                        <div className="h-8 w-px bg-gray-200 dark:bg-white/10 mx-2"></div>
                        <div className="flex items-center gap-3 pl-2">
                            <p className="text-sm font-bold text-gray-900 dark:text-white hidden sm:block">Master Admin</p>
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 dark:from-brand dark:to-brand-violet flex items-center justify-center text-white font-black text-lg border-2 border-white dark:border-surface shadow-sm">A</div>
                        </div>
                        <button
                            type="button"
                            onClick={handleSignOut}
                            disabled={isSigningOut}
                            aria-label="Sign out of administrator account"
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface px-3 text-sm font-bold text-slate-600 dark:text-slate-300 transition hover:border-rose-200 dark:hover:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-wait disabled:opacity-60"
                        >
                            {isSigningOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                            <span className="hidden xl:inline">Sign out</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 mt-8">
                <TodayDashboard
                    role="Administrator"
                    title="Today across Mathswiz"
                    description="Start with the items that need attention, then move into detailed platform operations."
                    metrics={[
                        { label: 'Users', value: stats.totalUsers, hint: 'registered accounts', icon: Users, tone: 'indigo' },
                        { label: 'Active batches', value: stats.totalBatches, hint: 'teaching groups', icon: LayoutDashboard, tone: 'amber' },
                        { label: 'Active today', value: stats.activeSessions, hint: 'last 24 hours', icon: Activity, tone: 'sky' },
                        { label: 'Revenue', value: `₹${stats.revenue.toLocaleString('en-IN')}`, hint: 'paid records', icon: DollarSign, tone: 'emerald' },
                    ]}
                    priorities={[
                        { title: `${pendingApprovals.length} account approvals`, detail: pendingApprovals.length ? 'Review new users before they can enter protected workspaces.' : 'All account requests have been reviewed.', tone: pendingApprovals.length ? 'attention' : 'success' },
                        { title: `${questionBankStats?.pending ?? 0} questions awaiting review`, detail: 'Keep the shared question bank accurate and classroom-ready.', tone: (questionBankStats?.pending ?? 0) ? 'attention' : 'success' },
                    ]}
                    actions={[
                        { label: 'Review approvals', icon: UserCheck, onClick: () => setActiveTab('Approvals') },
                        { label: 'Create a batch', icon: Plus, onClick: () => setIsCreateBatchOpen(true) },
                        { label: 'Open question bank', icon: BookOpen, onClick: () => setActiveTab('Question Bank') },
                    ]}
                />
                {/* DEEP INTELLIGENCE / QUICK ACTIONS - Prominent Ingestion & Explorer */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <button onClick={() => window.location.href = '/admin/ingestion'} className="group bg-gradient-to-br from-indigo-900 to-indigo-950 p-6 rounded-3xl border border-indigo-500/30 shadow-xl shadow-indigo-950/20 hover:scale-[1.01] transition-all flex items-center justify-between overflow-hidden relative">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Upload className="w-24 h-24 text-white" />
                        </div>
                        <div className="relative z-10">
                            <div className="w-12 h-12 bg-indigo-500/20 rounded-2xl flex items-center justify-center mb-4 border border-indigo-400/30">
                                <Upload className="w-6 h-6 text-indigo-400" />
                            </div>
                            <h3 className="text-xl font-black text-white mb-2">Ingestion Hub</h3>
                            <p className="text-indigo-200/60 text-xs font-bold max-w-xs">PDF, Images, URLs, and Excel - all in one place.</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white group-hover:bg-indigo-600 transition-colors">
                            <ArrowUpRight className="w-5 h-5" />
                        </div>
                    </button>

                    <button onClick={() => window.location.href = '/admin/question-bank'} className="group bg-gradient-to-br from-amber-900 to-amber-950 p-6 rounded-3xl border border-amber-500/30 shadow-xl shadow-amber-950/20 hover:scale-[1.01] transition-all flex items-center justify-between overflow-hidden relative">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Clock className="w-24 h-24 text-white" />
                        </div>
                        <div className="relative z-10">
                            <div className="w-12 h-12 bg-amber-500/20 rounded-2xl flex items-center justify-center mb-4 border border-amber-400/30">
                                <Clock className="w-6 h-6 text-amber-400" />
                            </div>
                            <h3 className="text-xl font-black text-white mb-2">Question Review</h3>
                            <p className="text-amber-200/60 text-xs font-bold max-w-xs">{questionBankStats?.pendingTeacherReview || 0} teacher questions awaiting your approval.</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white group-hover:bg-amber-600 transition-colors">
                            <ArrowUpRight className="w-5 h-5" />
                        </div>
                    </button>

                    <button onClick={() => setActiveTab('Question Bank')} className="group bg-gradient-to-br from-slate-900 to-slate-950 p-6 rounded-3xl border border-slate-700/50 shadow-xl shadow-slate-950/20 hover:scale-[1.01] transition-all flex items-center justify-between overflow-hidden relative">
                        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                            <BookOpen className="w-24 h-24 text-white" />
                        </div>
                        <div className="relative z-10">
                            <div className="w-12 h-12 bg-slate-700/50 rounded-2xl flex items-center justify-center mb-4 border border-slate-600/50">
                                <BookOpen className="w-6 h-6 text-slate-400" />
                            </div>
                            <h3 className="text-xl font-black text-white mb-2">Question Bank</h3>
                            <p className="text-slate-400 text-xs font-bold max-w-xs">{questionBankStats?.total || 0} questions in the repository.</p>
                            <div className="flex flex-wrap gap-1.5 mt-3">
                                <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded text-[10px] font-bold">{questionBankStats?.approved || 0} Approved</span>
                                <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded text-[10px] font-bold">{questionBankStats?.pending || 0} Pending</span>
                                <span className="bg-slate-600/30 text-slate-400 px-2 py-0.5 rounded text-[10px] font-bold">{questionBankStats?.draft || 0} Drafts</span>
                                <span className="bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded text-[10px] font-bold">{questionBankStats?.public || 0} Public</span>
                            </div>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white group-hover:bg-slate-700 transition-colors">
                            <ArrowUpRight className="w-5 h-5" />
                        </div>
                    </button>
                </div>

                <div className="animate-in fade-in duration-300">
                    {/* Platform Overview Tab */}
                    {activeTab === 'Platform Overview' && (
                        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                             <PlatformOverview 
                                totalPending={users.filter(u => u.accountStatus === 'PENDING').length} 
                                onActionNow={() => setActiveTab('User Directory')} 
                            />
                        </div>
                    )}

                    {/* Batches: every batch and its students, including those imported from Teams */}
                    {activeTab === 'Batches' && (
                        <div className="space-y-6 animate-in fade-in duration-300">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Batches</h2>
                                    <p className="text-sm text-gray-500 dark:text-slate-400">{batches.length} batches. Class teams in Microsoft Teams become batches when you sync.</p>
                                </div>
                                {teamsSyncButton}
                            </div>
                            <TeamsSyncSummary report={teamsReport} />
                            <BatchesPanel batches={batches} />
                        </div>
                    )}

                    {/* Live Classes: the Teams calendar, recordings and scheduling */}
                    {activeTab === 'Live Classes' && (
                        <div className="animate-in fade-in duration-300">
                            <LiveClassCalendar batches={batches} />
                        </div>
                    )}

                    {/* User Directory Tab */}
                    {activeTab === 'User Directory' && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-sm text-gray-500 dark:text-slate-400">Students and batches in your Microsoft Teams classes are imported and approved as Premium automatically.</p>
                                {teamsSyncButton}
                            </div>
                            <TeamsSyncSummary report={teamsReport} />
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                <SummaryTile title="Total Students" value={stats.userDirectory?.totalStudents} icon={Users} color="text-indigo-600" bg="bg-indigo-50" />
                                <SummaryTile title="Active Subscriptions" value={stats.userDirectory?.activeEnrolled} icon={CheckCircle2} color="text-emerald-600" bg="bg-emerald-50" detail="Enrolled in batches" />
                                <SummaryTile title="Suspended" value={stats.userDirectory?.suspended} icon={AlertCircle} color="text-red-600" bg="bg-red-50" />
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
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <SummaryTile title="Total Exams Created" value={stats.testEngine?.total} icon={LayoutDashboard} color="text-indigo-600" bg="bg-indigo-50" />
                                <SummaryTile title="Live & Published" value={stats.testEngine?.published} icon={CheckCircle2} color="text-emerald-600" bg="bg-emerald-50" />
                            </div>
                            <TestEngineCreator />
                        </div>
                    )}
                    
                    {/* CRM & Features Tabs */}
                    {activeTab === 'Lead CRM' && <div className="animate-in fade-in duration-500"><LeadCRM leads={leads} /></div>}
                    {activeTab === 'Reports & Export' && (
                        <div className="animate-in fade-in duration-500 space-y-10">
                            <ReportsExport stats={stats} users={users} leads={leads} payments={payments} />
                            <AdminReportingPanel />
                        </div>
                    )}
                    {activeTab === 'Approvals' && <ApprovalsTab />}
                    {activeTab === 'System Features' && (
                        <div className="animate-in fade-in duration-500">
                            <SystemFeatures coupons={coupons} banners={banners} notifications={notifications} />
                        </div>
                    )}

                    {/* Fee Management Tab */}
                    {activeTab === 'Question Bank' && (
                        <div className="animate-in fade-in duration-500 bg-white p-6 rounded-2xl border border-gray-200">
                            <QuestionBankStats onStatsChange={handleQuestionStatsChange} />
                        </div>
                    )}
                    {activeTab === 'Fee Management' && (
                        <div className="space-y-12 animate-in fade-in duration-500">
                            <FeeStructureGenerator />
                            <FeeManagement payments={payments} />
                        </div>
                    )}
                </div>
            </div>

            {/* Drawer: Create Batch */}
            {isCreateBatchOpen && (
                <>
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] animate-in fade-in" onClick={() => setIsCreateBatchOpen(false)} />
                    <div className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white z-[70] shadow-2xl border-l border-gray-100 animate-in slide-in-from-right duration-300 flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 tracking-tight">Create New Batch</h3>
                                <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mt-1">Institutional Operations</p>
                            </div>
                            <button onClick={() => setIsCreateBatchOpen(false)} className="w-10 h-10 bg-white border border-gray-200 rounded-xl flex items-center justify-center text-gray-400 hover:text-gray-900 transition-all hover:border-gray-300">
                                <XCircle className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Batch Name</label>
                                    <input 
                                        type="text" 
                                        placeholder="e.g., Target JEE 2026 Morning" 
                                        value={newBatch.name} 
                                        onChange={e => setNewBatch({ ...newBatch, name: e.target.value })}
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium transition" 
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Unique Batch Code</label>
                                    <input 
                                        type="text" 
                                        placeholder="e.g., JEE26M" 
                                        value={newBatch.code} 
                                        onChange={e => setNewBatch({ ...newBatch, code: e.target.value.toUpperCase() })}
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium transition uppercase" 
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Class / Segment</label>
                                        <select 
                                            value={newBatch.class} 
                                            onChange={e => setNewBatch({ ...newBatch, class: e.target.value })}
                                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium transition"
                                        >
                                            <option>Class 12</option>
                                            <option>Class 11</option>
                                            <option>Repeaters</option>
                                            <option>NDA Entrance</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Start Date</label>
                                        <input 
                                            type="date" 
                                            value={newBatch.startDate} 
                                            onChange={e => setNewBatch({ ...newBatch, startDate: e.target.value })}
                                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium transition" 
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Assigned Teacher</label>
                                    <select 
                                        value={newBatch.teacherId} 
                                        onChange={e => setNewBatch({ ...newBatch, teacherId: e.target.value })}
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-medium transition"
                                    >
                                        <option value="">Select a Teacher</option>
                                        {users.filter(u => u.role === 'TEACHER').map(teacher => (
                                            <option key={teacher.id} value={teacher.id}>{teacher.firstName} {teacher.lastName}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex gap-3">
                                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
                                <p className="text-[11px] font-medium text-amber-800 leading-relaxed">
                                    Batch codes are used by students to request enrollment. Make sure the code is easy to remember yet unique to this session.
                                </p>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-100 bg-gray-50 flex gap-3">
                            <button 
                                onClick={() => setIsCreateBatchOpen(false)}
                                className="flex-1 px-6 py-3 bg-white border border-gray-200 rounded-xl font-bold text-gray-600 hover:bg-gray-100 transition shadow-sm"
                            >
                                Cancel
                            </button>
                            <button 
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
                                className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition shadow-lg shadow-indigo-100"
                            >
                                Launch Batch
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

