'use client';

import React, { useState, useEffect } from 'react';
import { Layers, FileText, Plus, Users, CheckCircle2, Lock, MessageSquare, ClipboardList, PenSquare, Trash2, Download, Video, Link as LinkIcon, Book, Loader2, RefreshCw, Inbox, X } from 'lucide-react';
import { QuestionBankStudio } from "@/components/admin/QuestionBankStudio";
import { TestEngineCreator } from "@/components/admin/TestEngineCreator";
import { PlatformOverview } from "@/components/admin/PlatformOverview";
import { TodayDashboard } from "@/components/dashboard/TodayDashboard";
import { LiveClassCalendar } from "@/components/admin/LiveClassCalendar";
import { FeeManagement } from "@/components/admin/FeeManagement";
import { FeeStructureGenerator } from "@/components/admin/FeeStructureGenerator";
import { LeadCRM } from "@/components/admin/LeadCRM";
import { ReportsExport } from "@/components/admin/ReportsExport";
import KnowledgeBasePage from "../knowledge-base/KnowledgeBaseClient";
import { createBatchAction, deleteBatchAction } from "@/actions/batchActions";
import { createMaterialAction, updateMaterialAction, deleteMaterialAction } from "@/actions/materialActions";
// @ts-ignore
import { MaterialType } from "@prisma/client";
import { toast } from "react-hot-toast";
import { signOut, useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PremiumBanner, PremiumFeatureNotice } from '@/components/PremiumAccess';

interface Batch {
    id: string;
    batchCode: string;
    course: { title: string };
    studentCount: number;
}

export default function TeacherDashboardClient({ 
    initialBatches = [], 
    initialPendingEnrollments = [], 
    initialPendingParents = [],
    initialMaterials = [],
    initialPayments = [],
    initialLeads = [],
    initialUsers = [],
    initialNotices = [],
    initialEngagementData = [],
    initialDoubtsCount = 0,
    teacherId = '',
    isPremium = false,
    initialStats = { totalStudents: 0, pendingAssignments: 0, liveTests: 0, activeNow: 0 }
}: any) {
    const [isSigningOut, setIsSigningOut] = useState(false);
    const { data: session } = useSession();
    const searchParams = useSearchParams();
    const [activeTab, setActiveTab] = useState<'Platform Overview' | 'Live Classes' | 'User Directory' | 'Lead CRM' | 'Question Bank' | 'Test & Exam Engine' | 'Study Materials' | 'Fee Management' | 'Reports & Export' | 'System Features' | 'AI Training Content'>('Platform Overview');
    const lockedTabs = new Set(['Live Classes', 'Lead CRM', 'Question Bank', 'Test & Exam Engine', 'AI Training Content', 'Study Materials', 'Fee Management', 'Reports & Export', 'System Features']);
    const dashboardTabs = ['Platform Overview', 'Live Classes', 'User Directory', 'Lead CRM', 'Question Bank', 'Test & Exam Engine', 'AI Training Content', 'Study Materials', 'Fee Management', 'Reports & Export', 'System Features'] as const;

    useEffect(() => {
        const tab = searchParams.get('tab');
        if (tab && dashboardTabs.includes(tab as typeof dashboardTabs[number])) setActiveTab(tab as typeof activeTab);
    }, [searchParams]);

    // State initialized with Server-fetched data
    const [batches, setBatches] = useState<Batch[]>(initialBatches);
    const [pendingEnrollments, setPendingEnrollments] = useState<any[]>(initialPendingEnrollments);
    const [pendingParents, setPendingParents] = useState<any[]>(initialPendingParents);
    const [totalStudents, setTotalStudents] = useState<number>(initialStats.totalStudents);
    const [pendingAssignments, setPendingAssignments] = useState<number>(initialStats.pendingAssignments);
    const [liveTests, setLiveTests] = useState<number>(initialStats.liveTests);
    const [activeNow, setActiveNow] = useState<number>(initialStats.activeNow);
    const [materials, setMaterials] = useState<any[]>(initialMaterials);
    const [payments, setPayments] = useState<any[]>(initialPayments);
    const [leads, setLeads] = useState<any[]>(initialLeads);
    const [users, setUsers] = useState<any[]>(initialUsers);
    const [notices, setNotices] = useState<any[]>(initialNotices);
    const [engagementData, setEngagementData] = useState(initialEngagementData);
    const [doubtsCount, setDoubtsCount] = useState(initialDoubtsCount);
    const [isSyncingTeams, setIsSyncingTeams] = useState(false);

    // Notice form state
    const [noticeTitle, setNoticeTitle] = useState('');
    const [noticeContent, setNoticeContent] = useState('');
    const [noticeBatchId, setNoticeBatchId] = useState('');
    const [isPostingNotice, setIsPostingNotice] = useState(false);

    const [isAddBatchModalOpen, setAddBatchModalOpen] = useState(false);
    const [newCourseName, setNewCourseName] = useState('');
    const [newBatchCode, setNewBatchCode] = useState('');
    const [newBatchDate, setNewBatchDate] = useState('');
    const [isScheduleTestModalOpen, setIsScheduleTestModalOpen] = useState(false);
    const [testToSchedule, setTestToSchedule] = useState('');

    const [isMaterialModalOpen, setMaterialModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState<any>(null);

    const hasAutoSynced = React.useRef(false);

    // Re-fetch periodically or on demand if needed, but primary load is from props
    const fetchDashboardData = async () => {
        if (!isPremium) return;
        try {
            const timestamp = new Date().getTime();
            const res = await fetch(`/api/teacher/dashboard-data?t=${timestamp}`, { cache: 'no-store' });
            const data = await res.json();
            if (data.batches) setBatches(data.batches);
            if (data.pendingEnrollments) setPendingEnrollments(data.pendingEnrollments);
            if (data.pendingParents) setPendingParents(data.pendingParents);
            if (typeof data.totalStudents === 'number') setTotalStudents(data.totalStudents);
            if (typeof data.pendingAssignments === 'number') setPendingAssignments(data.pendingAssignments);
            if (typeof data.liveTests === 'number') setLiveTests(data.liveTests);
            if (typeof data.activeNow === 'number') setActiveNow(data.activeNow);
            if (Array.isArray(data.engagementData)) setEngagementData(data.engagementData);
            if (typeof data.doubtsCount === 'number') setDoubtsCount(data.doubtsCount);
            if (data.materials) setMaterials(data.materials);
            if (data.payments) setPayments(data.payments);
            if (data.users) setUsers(data.users);
        } catch (error) {
            console.error("Failed to re-fetch teacher dashboard data", error);
        }
    };

    // Sync materials if props change
    useEffect(() => { setMaterials(initialMaterials); }, [initialMaterials]);

    // 🚀 INSTANT PERSISTENCE & AUTO-SYNC (Task Implementation)
    useEffect(() => {
        // 1. Immediate Load: Show last known data from DB instantly
        if (isPremium) fetchDashboardData();

        // 2. Silent Background Sync: Refresh in background if MS token exists
        const token = (session as any)?.accessToken;
        if (isPremium && token && !hasAutoSynced.current) {
            hasAutoSynced.current = true;
            // Trigger sync silently after a short delay
            const timeoutId = setTimeout(() => {
                handleGlobalSyncTeams(true); // true = silent mode
            }, 1000);
            return () => clearTimeout(timeoutId);
        }
    }, [(session as any)?.accessToken, isPremium]);

    const handleApproval = async (targetId: string, action: 'APPROVED' | 'REJECTED', type: 'ENROLLMENT' | 'PARENT') => {
        try {
            const res = await fetch('/api/teacher/approvals', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ targetId, action, type })
            });
            if (res.ok) fetchDashboardData();
        } catch (error) {
            console.error("Failed to process approval", error);
        }
    };

    const handleAddBatch = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        
        try {
            // Call the Server Action instead of fetch()
            await createBatchAction(formData);
            
            toast.success("Batch created successfully!");
            // DO NOT MANUALLY UPDATE STATE HERE. 
            // The Server Action's `revalidatePath` will automatically fetch the new data
            // and pass it down through props.
            
            setAddBatchModalOpen(false);
            setNewCourseName('');
            setNewBatchCode('');
            setNewBatchDate('');
        } catch (error: any) {
            toast.error(error.message);
        }
    };

    const handleDeleteBatch = async (batchId: string) => {
        if (window.confirm("Are you sure you want to permanently delete this batch? All student enrollments will be lost.")) {
            try {
                await deleteBatchAction(batchId);
                toast.success("Batch deleted successfully!");
            } catch (error: any) {
                toast.error(error.message);
            }
        }
    };

    const handleGlobalSyncTeams = async (isSilent = false) => {
        if (!isSilent) setIsSyncingTeams(true);
        const toastId = !isSilent ? toast.loading("Auto-Syncing Microsoft Teams & Students...") : null;
        try {
            const res = await fetch('/api/admin/teams/sync', { 
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ autoDiscovery: true })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            
            if (!isSilent) {
                toast.success(data.message || "Teams auto-synced successfully!", { id: toastId ?? undefined, duration: 5000 });
                // Show detailed sync logs
                if (data.logs && data.logs.length > 0) {
                    data.logs.forEach((log: string) => toast(log, { duration: 4000 }));
                }
            }
            
            // Refresh counts and lists from DB once sync completes
            fetchDashboardData();
        } catch (error: any) {
            if (!isSilent) toast.error(error.message, { id: toastId ?? undefined });
        } finally {
            if (!isSilent) setIsSyncingTeams(false);
        }
    };

    const handleScheduleMeeting = async (batchId: string) => {
        const subject = prompt("Enter Meeting Subject (Optional):", "Live Class Session");
        if (subject === null) return;
        
        const startTime = new Date();
        const endTime = new Date(startTime.getTime() + 60 * 60 * 1000); // 1 hour later

        const toastId = toast.loading("Scheduling Teams Meeting...");
        try {
            const res = await fetch('/api/admin/teams/schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    batchId, 
                    subject, 
                    startTime: startTime.toISOString(), 
                    endTime: endTime.toISOString() 
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            
            toast.success("Meeting Scheduled! Link copied to clipboard.", { id: toastId });
            navigator.clipboard.writeText(data.joinUrl);
            window.open(data.joinUrl, '_blank');
            fetchDashboardData();
        } catch (error: any) {
            toast.error(error.message, { id: toastId });
        }
    };

    const handleMaterialSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        if (session?.user) formData.append('teacherId', (session.user as any).id);

        try {
            if (editingMaterial) {
                formData.append('id', editingMaterial.id);
                await updateMaterialAction(formData);
                toast.success("Material updated successfully!");
            } else {
                await createMaterialAction(formData);
                toast.success("Material added successfully!");
            }
            setMaterialModalOpen(false);
            setEditingMaterial(null);
        } catch (error: any) {
            toast.error(error.message);
        }
    };

    const handleDeleteMaterial = async (id: string) => {
        if (window.confirm("Are you sure you want to delete this material?")) {
            try {
                await deleteMaterialAction(id);
                toast.success("Material deleted!");
            } catch (error: any) {
                toast.error(error.message);
            }
        }
    };

    const totalPending = pendingEnrollments.length + pendingParents.length;

    const handleSignOut = async () => {
        setIsSigningOut(true);
        await signOut({ callbackUrl: '/login' });
    };

    return (
        <div className="mx-auto w-full max-w-7xl px-4 py-6 text-foreground sm:px-6 lg:px-8 lg:py-8">
            <TodayDashboard
                role="Teacher"
                title="Your teaching day"
                description="See the learners and classroom work that need your attention before opening the full workspace."
                metrics={[
                    { label: 'Students', value: totalStudents, hint: 'across your batches', icon: Users, tone: 'indigo' },
                    { label: 'Active batches', value: batches.length, hint: 'your teaching groups', icon: Layers, tone: 'amber' },
                    { label: 'Pending work', value: pendingAssignments, hint: 'assignments to action', icon: ClipboardList, tone: 'rose' },
                    { label: 'Live tests', value: liveTests, hint: 'currently available', icon: CheckCircle2, tone: 'emerald' },
                ]}
                priorities={[
                    { title: `${totalPending} enrollment requests`, detail: totalPending ? 'Approve or decline learners and parent links.' : 'No enrollment requests are waiting.', tone: totalPending ? 'attention' : 'success' },
                    { title: `${doubtsCount} open student doubts`, detail: doubtsCount ? 'Reply to learners who need help.' : 'Student questions are up to date.', tone: doubtsCount ? 'attention' : 'success' },
                ]}
                actions={[
                    { label: 'Review students', icon: Users, onClick: () => setActiveTab('User Directory') },
                    { label: isPremium ? 'Plan a live class' : 'Live classes (Premium)', icon: isPremium ? Video : Lock, onClick: () => setActiveTab('Live Classes') },
                    { label: isPremium ? 'Create or assign a test' : 'Test engine (Premium)', icon: isPremium ? ClipboardList : Lock, onClick: () => setActiveTab('Test & Exam Engine') },
                ]}
            />
            {!isPremium && <PremiumBanner audience="teacher" />}

            {/* The open section sits on the page itself: each one draws its own panels, so nothing nests card in card. */}
            <div className="min-h-[500px] min-w-0">
                {activeTab === 'Platform Overview' && (
                    <PlatformOverview
                        totalPending={totalPending}
                        doubtsCount={doubtsCount}
                        engagementData={engagementData}
                        onActionNow={() => setActiveTab('User Directory')}
                    />
                )}

                {activeTab === 'Live Classes' && (!isPremium ? <PremiumFeatureNotice title="Live class tools are locked" description="Premium teachers can schedule lessons, share meeting links, and manage their live classroom here." /> : (
                    <LiveClassCalendar teacherId={teacherId} batches={batches} />
                ))}

                {activeTab === 'User Directory' && (
                    <div className="space-y-8">
                        <section aria-labelledby="roster-figures" className={`${PANEL} p-5 sm:p-6`}>
                            <h2 id="roster-figures" className="sr-only">Students in your batches</h2>
                            <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:divide-x sm:divide-border-subtle">
                                {[
                                    { label: 'Total Students (My Batches)', value: users.filter(u => u.role === 'STUDENT').length, tone: 'text-foreground' },
                                    { label: 'Active Students', value: users.filter(u => u.role === 'STUDENT' && u.accountStatus !== 'SUSPENDED').length, tone: 'text-emerald-700 dark:text-emerald-400' },
                                    { label: 'Suspended Students', value: users.filter(u => u.role === 'STUDENT' && u.accountStatus === 'SUSPENDED').length, tone: 'text-red-700 dark:text-red-400' },
                                ].map((m) => (
                                    <div key={m.label} className="sm:px-5 sm:first:pl-0">
                                        <dt className="text-sm font-bold text-muted-ink">{m.label}</dt>
                                        <dd className={`mt-1 font-display text-3xl font-semibold tabular-nums ${m.tone}`}>{m.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <div className="grid gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                            <section aria-labelledby="active-batches" className="min-w-0">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <h2 id="active-batches" className="font-display text-xl font-semibold text-foreground">Active Batches</h2>
                                    <div className="flex flex-wrap gap-2">
                                        <button type="button" onClick={() => handleGlobalSyncTeams(false)} disabled={isSyncingTeams} className="app-secondary">
                                            <RefreshCw className={`h-4 w-4 ${isSyncingTeams ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden /> Sync MS Teams
                                        </button>
                                        <button type="button" onClick={() => setAddBatchModalOpen(true)} className="app-primary">
                                            <Plus className="h-4 w-4" aria-hidden /> Generate Batch
                                        </button>
                                    </div>
                                </div>
                                <div className={`${PANEL} overflow-x-auto`}>
                                    <table className="min-w-full divide-y divide-border-subtle">
                                        <thead>
                                            <tr>
                                                <th scope="col" className={TH}>Batch Code</th>
                                                <th scope="col" className={TH}>Course</th>
                                                <th scope="col" className={`${TH} text-right`}>Manage</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border-subtle">
                                            {batches.map((batch: any) => (
                                                <tr key={batch.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted">
                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        <span className="mr-2 rounded-lg bg-surface-muted px-2 py-1 font-mono text-sm font-bold text-foreground">{batch.batchCode}</span>
                                                        <button type="button" onClick={() => navigator.clipboard.writeText(batch.batchCode)} className={TEXT_BTN}>Copy Link</button>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-foreground">{batch.course?.title}</td>
                                                    <td className="whitespace-nowrap px-4 py-2 text-right">
                                                        <div className="flex justify-end gap-1">
                                                            {batch.oneNoteUrl && (
                                                                <a href={batch.oneNoteUrl} target="_blank" rel="noopener noreferrer" className={ICON_BTN} title="Open Class Notebook" aria-label="Open Class Notebook">
                                                                    <Book size={16} aria-hidden />
                                                                </a>
                                                            )}
                                                            {batch.teamChatUrl && (
                                                                <a href={batch.teamChatUrl} target="_blank" rel="noopener noreferrer" className={ICON_BTN} title="Open MS Teams Chat" aria-label="Open MS Teams Chat">
                                                                    <MessageSquare size={16} aria-hidden />
                                                                </a>
                                                            )}
                                                            <Link href={`/teacher/batch-management/${batch.id}`} className={ICON_BTN} title="Manage Students" aria-label="Manage Students">
                                                                <Users size={16} aria-hidden />
                                                            </Link>
                                                            <button type="button" onClick={() => handleDeleteBatch(batch.id)} className={`${ICON_BTN} hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10 dark:hover:text-red-300`} title="Delete Batch" aria-label="Delete Batch">
                                                                <Trash2 size={16} aria-hidden />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {batches.length === 0 && (
                                                <tr><td colSpan={3} className="px-4 py-8 text-center text-sm text-muted-ink">No active batches available.</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>

                            <section aria-labelledby="authorization-queue" className="min-w-0">
                                <h2 id="authorization-queue" className="mb-4 flex min-h-11 items-center font-display text-xl font-semibold text-foreground">Authorization Queue</h2>
                                <div className={`${PANEL} divide-y divide-border-subtle`}>
                                    <div>
                                        <h3 className="px-5 pt-4 text-sm font-bold text-muted-ink">Student Enrollments ({pendingEnrollments.length})</h3>
                                        {pendingEnrollments.length > 0 ? (
                                            <ul className="divide-y divide-border-subtle">
                                                {pendingEnrollments.map((enr) => (
                                                    <li key={enr.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-foreground">{enr.student?.firstName} {enr.student?.lastName}</p>
                                                            <p className="truncate text-sm text-muted-ink">{enr.student?.email}</p>
                                                            <p className="text-sm text-muted-ink">Phone: {enr.student?.phone || enr.student?.mobileNumber || "N/A"}</p>
                                                            <p className="mt-1 font-mono text-sm font-bold text-brand">{(enr.batch as any)?.code || (enr.batch as any)?.batchCode}</p>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <button type="button" onClick={() => handleApproval(enr.id, 'APPROVED', 'ENROLLMENT')} className={`${SMALL_BTN} text-emerald-800 dark:text-emerald-300`}>Allow</button>
                                                            <button type="button" onClick={() => handleApproval(enr.id, 'REJECTED', 'ENROLLMENT')} className={`${SMALL_BTN} text-red-700 dark:text-red-300`}>Deny</button>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="px-5 pb-4 pt-2 text-sm text-muted-ink">No pending student enrollments.</p>
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="px-5 pt-4 text-sm font-bold text-muted-ink">Parent Accounts ({pendingParents.length})</h3>
                                        {pendingParents.length > 0 ? (
                                            <ul className="divide-y divide-border-subtle">
                                                {pendingParents.map((parent) => (
                                                    <li key={parent.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-foreground">{parent.firstName} {parent.lastName}</p>
                                                            <p className="truncate text-sm text-muted-ink">{parent.email}</p>
                                                            <p className="mt-1 text-sm font-bold text-amber-800 dark:text-amber-300">Parent Registration</p>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <button type="button" onClick={() => handleApproval(parent.id, 'APPROVED', 'PARENT')} className={`${SMALL_BTN} text-emerald-800 dark:text-emerald-300`}>Verify</button>
                                                            <button type="button" onClick={() => handleApproval(parent.id, 'REJECTED', 'PARENT')} className={`${SMALL_BTN} text-red-700 dark:text-red-300`}>Reject</button>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="px-5 pb-4 pt-2 text-sm text-muted-ink">No pending parent verifications.</p>
                                        )}
                                    </div>
                                </div>
                            </section>
                        </div>

                        <section aria-labelledby="all-students">
                            <h2 id="all-students" className="mb-4 font-display text-xl font-semibold text-foreground">All Enrolled Students</h2>
                            <div className={`${PANEL} overflow-x-auto`}>
                                <table className="min-w-full divide-y divide-border-subtle">
                                    <thead>
                                        <tr>
                                            <th scope="col" className={TH}>Student Name</th>
                                            <th scope="col" className={TH}>Email</th>
                                            <th scope="col" className={TH}>Status</th>
                                            <th scope="col" className={`${TH} text-right`}>Joined</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle">
                                        {users.filter(u => u.role === 'STUDENT').map((student) => (
                                            <tr key={student.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted">
                                                <td className="whitespace-nowrap px-4 py-3 font-bold text-foreground">{student.firstName} {student.lastName}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-ink">{student.email}</td>
                                                <td className="whitespace-nowrap px-4 py-3">
                                                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-bold ${student.accountStatus === 'SUSPENDED' ? 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'}`}>
                                                        {statusLabel(student.accountStatus)}
                                                    </span>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums text-muted-ink">{new Date(student.createdAt).toLocaleDateString()}</td>
                                            </tr>
                                        ))}
                                        {users.filter(u => u.role === 'STUDENT').length === 0 && (
                                            <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-muted-ink">No students found. Enroll students via MS Teams Sync or manually.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                )}

                {activeTab === 'Test & Exam Engine' && (!isPremium ? <PremiumFeatureNotice title="Test & Exam Engine is locked" description="Premium teachers can build, assign, and analyse class assessments from this workspace." /> : <TestEngineCreator stats={{ liveTests, pendingAssignments }} />)}

                {activeTab === 'Question Bank' && (!isPremium ? <PremiumFeatureNotice title="Question Bank is locked" description="Premium teachers can curate questions, build collections, and use verified items in assessments." /> : <QuestionBankStudio />)}

                {activeTab === 'Study Materials' && (!isPremium ? <PremiumFeatureNotice title="Study materials are locked" description="Premium teachers can upload revision packs, videos, worksheets, and free samples for their learners." /> : (
                    <section aria-labelledby="materials-heading">
                        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <h2 id="materials-heading" className="font-display text-2xl font-semibold text-foreground">Study Materials</h2>
                                <p className="mt-1 text-muted-ink">Manage PDFs, Formulas, and Video links for your students.</p>
                            </div>
                            <button type="button" onClick={() => { setEditingMaterial(null); setMaterialModalOpen(true); }} className="app-primary">
                                <Plus className="h-4 w-4" aria-hidden /> Add Material
                            </button>
                        </div>

                        {materials.length === 0 ? (
                            <div className="dashboard-empty">
                                <Book className="mx-auto mb-3 h-8 w-8" aria-hidden />
                                <p className="font-bold">No materials uploaded yet. Start by adding your first PDF or Video link.</p>
                            </div>
                        ) : (
                            <div className={`${PANEL} overflow-x-auto`}>
                                <table className="min-w-full divide-y divide-border-subtle">
                                    <thead>
                                        <tr>
                                            <th scope="col" className={TH}>Material</th>
                                            <th scope="col" className={TH}>Class</th>
                                            <th scope="col" className={TH}>Subject</th>
                                            <th scope="col" className={`${TH} text-right`}><span className="sr-only">Actions</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle">
                                        {materials.map((mat: any) => (
                                            <tr key={mat.id} className="align-top">
                                                <td className="px-4 py-3">
                                                    <div className="flex gap-3">
                                                        <span className="mt-0.5 shrink-0 text-muted-ink" aria-hidden>
                                                            {mat.type === 'VIDEO' ? <Video className="h-5 w-5" /> : mat.type === 'PDF' ? <FileText className="h-5 w-5" /> : <LinkIcon className="h-5 w-5" />}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <h3 className="font-bold text-foreground">{mat.title}</h3>
                                                            <p className="line-clamp-2 max-w-prose text-sm text-muted-ink">{mat.description || "No description provided."}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-sm font-bold text-foreground">{mat.class || "All Classes"}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-ink">{mat.subject || "General"}</td>
                                                <td className="whitespace-nowrap px-4 py-2">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <a href={mat.contentUrl} target="_blank" rel="noopener noreferrer" className="app-secondary min-h-10 px-3">
                                                            <Download className="h-4 w-4" aria-hidden /> View / Download
                                                        </a>
                                                        <button type="button" onClick={() => { setEditingMaterial(mat); setMaterialModalOpen(true); }} className={ICON_BTN} aria-label={`Edit ${mat.title}`} title="Edit">
                                                            <PenSquare className="h-4 w-4" aria-hidden />
                                                        </button>
                                                        <button type="button" onClick={() => handleDeleteMaterial(mat.id)} className={`${ICON_BTN} hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10 dark:hover:text-red-300`} aria-label={`Delete ${mat.title}`} title="Delete">
                                                            <Trash2 className="h-4 w-4" aria-hidden />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                ))}

                {activeTab === 'Fee Management' && (!isPremium ? <PremiumFeatureNotice title="Fee management is locked" description="Premium teachers can manage fee structures, payment records, and outstanding balances here." /> : (
                    <div className="space-y-12">
                        <FeeStructureGenerator />
                        <FeeManagement payments={payments} />
                    </div>
                ))}

                {activeTab === 'Lead CRM' && (!isPremium ? <PremiumFeatureNotice title="Lead CRM is locked" description="Premium teachers can manage enquiries and follow up with prospective learners here." /> : (
                    <LeadCRM leads={leads} teacherId={teacherId} />
                ))}

                {activeTab === 'Reports & Export' && (!isPremium ? <PremiumFeatureNotice title="Reports and exports are locked" description="Premium teachers can review class trends and export their teaching reports here." /> : (
                    <div className="space-y-8">
                        <section aria-labelledby="report-figures" className={`${PANEL} p-5 sm:p-6`}>
                            <h2 id="report-figures" className="sr-only">Report summary</h2>
                            <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
                                {[
                                    { label: 'Total Students', value: totalStudents },
                                    { label: 'Total Revenue', value: `₹${payments.filter((p: any) => p.status === 'PAID').reduce((acc: number, p: any) => acc + (p.amount || 0), 0).toLocaleString('en-IN')}` },
                                    { label: 'Leads Converted', value: leads.filter((l: any) => l.status?.toUpperCase() === 'CONVERTED').length },
                                    { label: 'Live Tests', value: liveTests },
                                ].map((m) => (
                                    <div key={m.label}>
                                        <dt className="text-sm font-bold text-muted-ink">{m.label}</dt>
                                        <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{m.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                        <ReportsExport
                            stats={{ totalStudents, liveTests, activeNow, testAttempts: [], studentProgress: [] }}
                            users={users}
                            leads={leads}
                            payments={payments}
                        />
                    </div>
                ))}

                {activeTab === 'System Features' && (!isPremium ? <PremiumFeatureNotice title="Class announcements are locked" description="Premium teachers can create classroom notices and manage their teaching tools here." /> : (
                    <div className="grid gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <section aria-labelledby="notice-board">
                            <h2 id="notice-board" className="font-display text-2xl font-semibold text-foreground">Notice & Announcement Board</h2>
                            <p className="mb-5 mt-1 text-sm text-muted-ink">Post batch-specific announcements that appear prominently on your students&apos; dashboards.</p>

                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    if (!noticeBatchId) { toast.error('Please select a batch'); return; }
                                    setIsPostingNotice(true);
                                    try {
                                        const res = await fetch('/api/teacher/notices', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({ title: noticeTitle, content: noticeContent, batchId: noticeBatchId }),
                                        });
                                        if (!res.ok) throw new Error((await res.json()).error);
                                        const newNotice = await res.json();
                                        setNotices([newNotice, ...notices]);
                                        setNoticeTitle('');
                                        setNoticeContent('');
                                        setNoticeBatchId('');
                                        toast.success('Announcement posted successfully!');
                                    } catch (err: any) {
                                        toast.error(err.message || 'Failed to post notice');
                                    } finally {
                                        setIsPostingNotice(false);
                                    }
                                }}
                                className={`${PANEL} space-y-4 p-5 sm:p-6`}
                            >
                                <h3 className="font-bold text-foreground">Create New Announcement</h3>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-1">
                                    <div>
                                        <label htmlFor="notice-title" className={LABEL}>Title</label>
                                        <input
                                            id="notice-title"
                                            required
                                            type="text"
                                            value={noticeTitle}
                                            onChange={(e) => setNoticeTitle(e.target.value)}
                                            placeholder="e.g. Class postponed to Saturday"
                                            className="app-field"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="notice-batch" className={LABEL}>Target Batch</label>
                                        <select
                                            id="notice-batch"
                                            required
                                            value={noticeBatchId}
                                            onChange={(e) => setNoticeBatchId(e.target.value)}
                                            className="app-field"
                                        >
                                            <option value="">Select a batch...</option>
                                            {batches.map((b: any) => (
                                                <option key={b.id} value={b.id}>{b.course?.title || b.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="notice-message" className={LABEL}>Message</label>
                                    <textarea
                                        id="notice-message"
                                        required
                                        rows={3}
                                        value={noticeContent}
                                        onChange={(e) => setNoticeContent(e.target.value)}
                                        placeholder="Write your announcement here..."
                                        className="app-field resize-none py-2.5"
                                    />
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={isPostingNotice || !noticeTitle.trim() || !noticeContent.trim() || !noticeBatchId}
                                        className="app-primary"
                                    >
                                        {isPostingNotice ? <><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> Posting...</> : <><Plus className="h-4 w-4" aria-hidden /> Post Announcement</>}
                                    </button>
                                </div>
                            </form>
                        </section>

                        <section aria-labelledby="posted-notices">
                            <h3 id="posted-notices" className="mb-4 font-display text-xl font-semibold text-foreground">Posted Announcements ({notices.length})</h3>
                            {notices.length === 0 ? (
                                <div className="dashboard-empty">
                                    <Inbox className="mx-auto mb-3 h-8 w-8" aria-hidden />
                                    <p className="font-bold">No announcements posted yet. Create your first one above.</p>
                                </div>
                            ) : (
                                <ul className={`${PANEL} divide-y divide-border-subtle`}>
                                    {notices.map((n: any) => (
                                        <li key={n.id} className="flex items-start justify-between gap-4 px-5 py-4">
                                            <div className="min-w-0 flex-1">
                                                <div className="mb-1 flex flex-wrap items-center gap-2">
                                                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-sm font-bold text-foreground">
                                                        {n.batch?.name || 'All Batches'}
                                                    </span>
                                                    <span className="text-sm text-muted-ink" suppressHydrationWarning>
                                                        {new Date(n.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                    </span>
                                                </div>
                                                <h4 className="font-bold text-foreground">{n.title}</h4>
                                                <p className="mt-1 line-clamp-2 text-sm text-muted-ink">{n.content}</p>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Delete announcement ${n.title}`}
                                                onClick={async () => {
                                                    if (!confirm('Delete this announcement?')) return;
                                                    try {
                                                        await fetch(`/api/teacher/notices?id=${n.id}`, { method: 'DELETE' });
                                                        setNotices(notices.filter((x: any) => x.id !== n.id));
                                                        toast.success('Announcement deleted');
                                                    } catch {
                                                        toast.error('Failed to delete');
                                                    }
                                                }}
                                                className={`${ICON_BTN} shrink-0 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10 dark:hover:text-red-300`}
                                            >
                                                <Trash2 className="h-4 w-4" aria-hidden />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </div>
                ))}

                {activeTab === 'AI Training Content' && (!isPremium ? <PremiumFeatureNotice title="AI training content is locked" description="Premium teachers can manage the AI-assisted content workspace here." /> : (
                    <KnowledgeBasePage />
                ))}
            </div>

            {/* Add Batch Right Drawer */}
            {isAddBatchModalOpen && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div className="absolute inset-0 bg-slate-950/40" onClick={() => setAddBatchModalOpen(false)}></div>
                    <div role="dialog" aria-modal="true" aria-labelledby="add-batch-title" className="relative flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
                            <h2 id="add-batch-title" className="font-display text-xl font-semibold text-foreground">Create New Batch</h2>
                            <button type="button" onClick={() => setAddBatchModalOpen(false)} className={ICON_BTN} aria-label="Close"><X className="h-5 w-5" aria-hidden /></button>
                        </div>
                        <form onSubmit={handleAddBatch} className="flex flex-1 flex-col">
                            <div className="flex-1 overflow-y-auto p-6">
                                <p className="mb-6 text-sm text-muted-ink">Set up a new batch space for your students. Fees are assigned individually later.</p>
                                <div className="space-y-5">
                                    <div>
                                        <label htmlFor="batch-name" className={LABEL}>Batch Name</label>
                                        <input id="batch-name" required name="name" type="text" value={newCourseName} onChange={(e) => setNewCourseName(e.target.value)} placeholder="e.g. Target JEE 2026" className="app-field" />
                                    </div>
                                    <div>
                                        <label htmlFor="batch-code" className={LABEL}>Batch Code</label>
                                        <input id="batch-code" required name="code" type="text" value={newBatchCode} onChange={(e) => setNewBatchCode(e.target.value)} placeholder="e.g. JEE26" className="app-field uppercase" />
                                    </div>
                                    <div>
                                        <label htmlFor="batch-start" className={LABEL}>Batch Start Date</label>
                                        <input id="batch-start" required name="startDate" type="date" value={newBatchDate} onChange={(e) => setNewBatchDate(e.target.value)} className="app-field" />
                                    </div>
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 border-t border-border-subtle bg-surface-muted px-6 py-4">
                                <button type="button" onClick={() => setAddBatchModalOpen(false)} className="app-secondary">Cancel</button>
                                <button type="submit" disabled={!newCourseName.trim() || !newBatchCode.trim() || !newBatchDate} className="app-primary">Generate Batch</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Material Modal (Drawer style) */}
            {isMaterialModalOpen && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div className="absolute inset-0 bg-slate-950/40" onClick={() => { setMaterialModalOpen(false); setEditingMaterial(null); }}></div>
                    <div role="dialog" aria-modal="true" aria-labelledby="material-title" className="relative flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
                        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
                            <h2 id="material-title" className="font-display text-xl font-semibold text-foreground">{editingMaterial ? 'Edit Material' : 'Add Study Material'}</h2>
                            <button type="button" onClick={() => { setMaterialModalOpen(false); setEditingMaterial(null); }} className={ICON_BTN} aria-label="Close"><X className="h-5 w-5" aria-hidden /></button>
                        </div>
                        <form onSubmit={handleMaterialSubmit} className="flex flex-1 flex-col">
                            <div className="flex-1 overflow-y-auto p-6">
                                <div className="space-y-5">
                                    <div>
                                        <label htmlFor="material-name" className={LABEL}>Title</label>
                                        <input id="material-name" required name="title" type="text" defaultValue={editingMaterial?.title} placeholder="e.g. Limit Formulas PDF" className="app-field" />
                                    </div>
                                    <div>
                                        <label htmlFor="material-description" className={LABEL}>Description</label>
                                        <textarea id="material-description" name="description" defaultValue={editingMaterial?.description} placeholder="Brief overview of the material..." className="app-field h-24 py-2.5" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="material-type" className={LABEL}>Type</label>
                                            <select id="material-type" name="type" required defaultValue={editingMaterial?.type || 'PDF'} className="app-field">
                                                <option value="PDF">PDF Document</option>
                                                <option value="VIDEO">Video Link</option>
                                                <option value="LINK">External Link</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="material-class" className={LABEL}>Class (Target Grade)</label>
                                            <select id="material-class" name="class" required defaultValue={editingMaterial?.class || ''} className="app-field">
                                                <option value="">Select Class...</option>
                                                <option value="Class 12">Class 12</option>
                                                <option value="Class 11">Class 11</option>
                                                <option value="Class 10">Class 10</option>
                                                <option value="Dropper">Dropper</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label htmlFor="material-url" className={LABEL}>Content URL</label>
                                        <input id="material-url" required name="contentUrl" type="url" defaultValue={editingMaterial?.contentUrl} placeholder="https://drive.google.com/... or https://youtube.com/..." className="app-field" />
                                    </div>
                                    <div>
                                        <label htmlFor="material-subject" className={LABEL}>Subject</label>
                                        <input id="material-subject" name="subject" type="text" defaultValue={editingMaterial?.subject} placeholder="e.g. Mathematics" className="app-field" />
                                    </div>
                                    <label className="flex min-h-11 items-center gap-3 text-sm font-bold text-foreground">
                                        <input type="checkbox" name="isFree" value="true" defaultChecked={editingMaterial?.isFree} className="h-5 w-5 rounded border-border-subtle accent-[var(--brand)]" />
                                        Make this material FREE for all classes
                                    </label>
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 border-t border-border-subtle bg-surface-muted px-6 py-4">
                                <button type="button" onClick={() => { setMaterialModalOpen(false); setEditingMaterial(null); }} className="app-secondary">Cancel</button>
                                <button type="submit" className="app-primary">
                                    {editingMaterial ? 'Update Material' : 'Publish Material'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

// One panel recipe, one table head, one icon button: the teacher workspace's shared pieces.
const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const TH = 'px-4 py-3 text-left text-sm font-bold text-muted-ink';
const LABEL = 'mb-1.5 block text-sm font-bold text-foreground';
const ICON_BTN = 'inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const SMALL_BTN = 'inline-flex min-h-10 items-center rounded-xl border border-border-subtle bg-surface px-3 text-sm font-bold transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const TEXT_BTN = 'rounded-md px-1 text-sm font-bold text-brand underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const statusLabel = (status?: string) => {
    const value = status || 'ACTIVE';
    return value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');
};
