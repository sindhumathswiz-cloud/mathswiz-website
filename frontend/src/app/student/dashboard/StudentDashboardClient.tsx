'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import UpiPayDialog from '@/components/payments/UpiPayDialog';
import { useSession } from 'next-auth/react';
import { BookOpen, FileText, CheckCircle, PlayCircle, Lock, Download, Calendar, BarChart3, PlusCircle, Bot, Sparkles, Loader2, XCircle, ClipboardList, Clock, CreditCard, Target, Star, MessageSquare, Video, ChevronRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { joinBatchAction } from "@/actions/studentActions";
import { setStudentGoalAction } from "@/actions/goalActions";
import PerformanceAnalytics from "@/components/PerformanceAnalytics";
import AchieveJourney from "@/components/AchieveJourney";
import BadgeCollection from "@/components/BadgeCollection";
import LeaderboardRankSummary from "@/components/LeaderboardRankSummary";
import PointsSummaryCard from "@/components/PointsSummaryCard";
import { TodayDashboard } from "@/components/dashboard/TodayDashboard";
import { PremiumBanner, PremiumFeatureNotice } from '@/components/PremiumAccess';
import { Screen, EmptyState, PANEL, ROW, LABEL, TAG, TEXT_LINK } from '../_components/screen';
import './receipt.css';
interface Props {
    initialEnrollments: any[];
    initialPayments: any[];
    initialSummary: { totalAmount: number; totalPaid: number; totalOutstanding: number; overdueAmount: number };
    initialMaterials: any[];
    initialTests: any[];
    initialAttempts: any[];
    initialGoal: { targetExam: string; targetScore: number } | null;
    initialNotices?: any[];
    initialProgress?: any[];
    defaultTab?: 'batches' | 'tests' | 'materials' | 'performance' | 'profile' | 'payments' | 'achieve' | 'live-classes';
    isPremium?: boolean;
}

const EMPTY_ARRAY: any[] = [];

export default function StudentDashboardClient({ 
    initialEnrollments: enrolledBatches = EMPTY_ARRAY, 
    initialPayments: payments = EMPTY_ARRAY, 
    initialSummary: paymentSummary = { totalAmount: 0, totalPaid: 0, totalOutstanding: 0, overdueAmount: 0 }, 
    initialMaterials: materials = EMPTY_ARRAY,
    initialTests: assignedTests = EMPTY_ARRAY,
    initialAttempts: attempts = EMPTY_ARRAY,
    initialGoal,
    initialNotices: notices = EMPTY_ARRAY,
    initialProgress: progress = EMPTY_ARRAY,
    defaultTab,
    isPremium = false
}: Props) {
    const { data: session } = useSession();
    type StudentTab = 'batches' | 'tests' | 'materials' | 'performance' | 'profile' | 'payments' | 'achieve' | 'live-classes';
    const searchParams = useSearchParams();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<StudentTab>(defaultTab || 'batches');
    const [payingFee, setPayingFee] = useState<any | null>(null);

    // The sidebar drives navigation for the dashboard-hosted sections (My
    // Batches / Live Classes / Profile) via ?tab= -- the routed sections
    // (tests/materials/performance/achieve/payments) keep using defaultTab.
    useEffect(() => {
        const tabParam = searchParams.get('tab') as StudentTab | null;
        if (tabParam) setActiveTab(tabParam);
    }, [searchParams]);
    const [goal, setGoal] = useState<{ targetExam: string; targetScore: number } | null>(initialGoal);
    const [goalFormExam, setGoalFormExam] = useState('');
    const [goalFormScore, setGoalFormScore] = useState('');
    const [isSavingGoal, setIsSavingGoal] = useState(false);
    const [batchCodeInput, setBatchCodeInput] = useState('');
    const [activePaymentForPDF, setActivePaymentForPDF] = useState<any>(null);
    const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);
    const [savingOptIn, setSavingOptIn] = useState(false);

    useEffect(() => {
        fetch('/api/student/preferences')
            .then((res) => res.json())
            .then((data) => setLeaderboardOptIn(Boolean(data.leaderboardOptIn)))
            .catch(() => {});
    }, []);

    const handleLeaderboardOptInChange = async (value: boolean) => {
        setLeaderboardOptIn(value);
        setSavingOptIn(true);
        try {
            const response = await fetch('/api/student/preferences', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ leaderboardOptIn: value }),
            });
            if (!response.ok) {
                setLeaderboardOptIn(!value);
                toast.error('Could not update your preference');
            }
        } catch {
            setLeaderboardOptIn(!value);
            toast.error('Could not update your preference');
        } finally {
            setSavingOptIn(false);
        }
    };

    const handleDownloadPDF = async (elementId: string, filename: string) => {
        const html2pdf = (await import('html2pdf.js')).default;
        const element = document.getElementById(elementId);
        if (!element) return;
        const opt = {
            margin:       10, // 10mm margin for strict adherence
            filename:     filename,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, windowWidth: 800 }, // Lock width for stability
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        } as const;
        html2pdf().set(opt).from(element).save();
    };
    
    const [joinSuccess, setJoinSuccess] = useState(false);
    const [joinError, setJoinError] = useState('');
    const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
    const [embeddedNotebook, setEmbeddedNotebook] = useState<string | null>(null);

    const handleJoinBatch = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setJoinError('');
        setJoinSuccess(false);

        const formData = new FormData(e.currentTarget);
        const code = formData.get("batchCode") as string;
        
        // Inject studentId for the server action
        const studentId = (session?.user as any)?.id;
        if (studentId) formData.append("studentId", studentId);

        if (!code?.trim()) {
            setJoinError('Please enter a batch code');
            return;
        }

        try {
            await joinBatchAction(formData);
            setJoinSuccess(true);
            setBatchCodeInput('');
            toast.success("Successfully requested to join batch!");
            setTimeout(() => setJoinSuccess(false), 3000);
        } catch (err: any) {
            setJoinError(err.message || 'Server error');
            toast.error(err.message || "Server error");
        }
    };

    const handleSaveGoal = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSavingGoal(true);
        const userId = (session?.user as any)?.id;
        if (!userId) { toast.error('Please log in again.'); setIsSavingGoal(false); return; }
        const formData = new FormData();
        formData.append('userId', userId);
        formData.append('targetExam', goalFormExam);
        formData.append('targetScore', goalFormScore);
        try {
            await setStudentGoalAction(formData);
            setGoal({ targetExam: goalFormExam, targetScore: parseFloat(goalFormScore) });
            toast.success('Goal saved! Track your progress here.');
        } catch (err: any) {
            toast.error(err.message || 'Failed to save goal.');
        } finally {
            setIsSavingGoal(false);
        }
    };

    // The routed sections (/student/tests, /materials, /performance, /achieve, /payments) pass defaultTab and
    // lead with their own title; the dashboard itself leads with the shared Today overview.
    const routed = Boolean(defaultTab);
    const heading = (id: string, text: string) => routed
        ? <h1 id={id} className="font-display text-3xl font-semibold text-foreground">{text}</h1>
        : <h2 id={id} className="font-display text-2xl font-semibold text-foreground">{text}</h2>;
    const liveClasses = enrolledBatches.flatMap((enr: any) => (enr.batch?.liveClasses || []).map((cls: any) => ({ cls, enr })));
    const liveClassRows = (cta: string) => (
        <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {liveClasses.map(({ cls, enr }: any) => (
                <li key={cls.id} className={ROW}>
                    <div className="min-w-0">
                        <p className="font-bold text-foreground">{cls.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-ink tabular-nums">
                            <span className="font-bold">{enr.batch?.name}</span>
                            <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden />{new Date(cls.startTime).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                            <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden />{new Date(cls.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} - {new Date(cls.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                        </p>
                    </div>
                    <a href={cls.meetingUrl} target="_blank" rel="noopener noreferrer" className="app-secondary shrink-0">
                        <PlayCircle className="h-4 w-4" aria-hidden /> {cta}
                    </a>
                </li>
            ))}
        </ul>
    );

    return (
        <Screen width="max-w-6xl">
                {!isPremium && <PremiumBanner audience="student" />}

                {!routed && (
                    <TodayDashboard
                        role="Student"
                        title={`Welcome back, ${(session?.user as any)?.firstName || 'Student'}`}
                        description="Your next lesson, assessment, and practice options are gathered here so you can start quickly."
                        metrics={[
                            { label: 'Batches', value: enrolledBatches.length, hint: 'active enrollments', icon: BookOpen, tone: 'indigo' },
                            { label: 'Assigned tests', value: assignedTests.length, hint: 'available assessments', icon: ClipboardList, tone: 'amber' },
                            { label: 'Completed', value: attempts.length, hint: 'test attempts', icon: CheckCircle, tone: 'emerald' },
                            { label: 'Fees due', value: `₹${paymentSummary.totalOutstanding.toLocaleString('en-IN')}`, hint: paymentSummary.overdueAmount ? 'includes overdue fees' : 'current outstanding', icon: CreditCard, tone: paymentSummary.overdueAmount ? 'rose' : 'sky' },
                        ]}
                        priorities={[
                            { title: assignedTests.length ? `${assignedTests.length} assigned tests` : 'No tests waiting', detail: assignedTests.length ? 'Choose an assessment and continue your progress.' : 'Use Practice Arena to keep your skills moving.', tone: assignedTests.length ? 'attention' : 'success' },
                            { title: notices.length ? `${notices.length} class notices` : 'No new notices', detail: notices.length ? 'Read the latest updates from your teachers.' : 'You are caught up with classroom updates.', tone: notices.length ? 'neutral' : 'success' },
                        ]}
                        actions={[
                            { label: isPremium ? 'Start practice' : 'Try free chapter', href: isPremium ? '/student/practice' : '/free-preview', icon: Target },
                            { label: isPremium ? 'Smart Practice' : 'Smart Practice (Premium)', href: isPremium ? '/student/practice?mode=smart' : '/pricing', icon: isPremium ? Sparkles : Lock },
                            { label: isPremium ? 'Ask Doubt Buddy' : 'Doubt Buddy (Premium)', href: isPremium ? '/student/doubt-buddy' : '/pricing', icon: isPremium ? Bot : Lock },
                            { label: isPremium ? 'View assigned tests' : 'Full test library (Premium)', icon: isPremium ? ClipboardList : Lock, onClick: () => isPremium ? setActiveTab('tests') : window.location.assign('/pricing') },
                        ]}
                    />
                )}

                <div className="space-y-6">

                    {activeTab === 'live-classes' && (!isPremium ? (
                        <PremiumFeatureNotice title="Live classes are a premium feature" description="Your free account keeps this classroom view visible. Subscribe to join live lessons and access recordings." />
                    ) : (
                        <section className="space-y-4" aria-labelledby="live-heading">
                             {heading('live-heading', 'Upcoming Live Classes')}
                             {liveClasses.length > 0 ? (
                                liveClassRows('Join Class Now')
                             ) : (
                                <EmptyState icon={Video} title="No live classes scheduled for your batches." />
                             )}
                        </section>
                    ))}

                    {activeTab === 'batches' && (
                        <>
                            {notices.length > 0 && (
                                <section aria-labelledby="notices-heading" className="space-y-3">
                                    <h2 id="notices-heading" className="font-display text-2xl font-semibold text-foreground">Class notices</h2>
                                    <ul className={`${PANEL} divide-y divide-border-subtle`}>
                                        {notices.map((notice) => (
                                            <li key={notice.id} className="flex gap-4 px-5 py-4 sm:px-6">
                                                <span className="mt-1.5 h-10 w-1 shrink-0 rounded-full bg-primary" aria-hidden />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                                        <h3 className="font-bold text-foreground">{notice.title}</h3>
                                                        <span className="text-sm text-muted-ink tabular-nums">{new Date(notice.createdAt).toLocaleDateString()}</span>
                                                    </div>
                                                    <p className="mt-1 text-sm text-foreground">{notice.content}</p>
                                                    <p className="mt-2 text-sm text-muted-ink">Posted by: {notice.teacher?.firstName} {notice.teacher?.lastName}</p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}

                            <section aria-labelledby="batches-heading" className="space-y-4">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                                    <div>
                                        <h2 id="batches-heading" className="font-display text-2xl font-semibold text-foreground">Enrolled Batches</h2>
                                        <p className="mt-1 text-sm text-muted-ink">Join another batch: enter the batch code shared by your teacher.</p>
                                    </div>
                                    <div className="w-full lg:w-auto">
                                        <form onSubmit={handleJoinBatch} className="flex gap-2">
                                            <input
                                                type="text"
                                                name="batchCode"
                                                aria-label="Batch code"
                                                placeholder="Batch code"
                                                value={batchCodeInput}
                                                onChange={(e) => setBatchCodeInput(e.target.value.toUpperCase())}
                                                aria-invalid={joinError ? true : undefined}
                                                className="app-field min-w-0 lg:w-52"
                                            />
                                            <button type="submit" className="app-secondary shrink-0">
                                                <PlusCircle className="h-4 w-4" aria-hidden /> Join
                                            </button>
                                        </form>
                                        <div aria-live="polite">
                                            {joinSuccess && <p className="mt-2 flex items-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-400"><CheckCircle className="h-4 w-4" aria-hidden /> Successfully requested!</p>}
                                            {joinError && <p className="mt-2 text-sm font-bold text-rose-700 dark:text-rose-400">{joinError}</p>}
                                        </div>
                                    </div>
                                </div>

                                {enrolledBatches.length === 0 ? (
                                    <EmptyState icon={BookOpen} title="No batches joined yet." detail="Enter a batch code above to get started." />
                                ) : (
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                                        {enrolledBatches.map((enr) => {
                                            const locked = enr.status === 'PENDING' || enr.status === 'SUSPENDED';
                                            return (
                                                <article key={enr.id} className={`${PANEL} flex flex-col p-5`}>
                                                    <div className="mb-3 flex items-start justify-between gap-3">
                                                        <span className={TAG}>{enr.batch?.code}</span>
                                                        {enr.status === 'PENDING' ? (
                                                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-300"><Clock className="h-4 w-4" aria-hidden /> Pending Admission</span>
                                                        ) : enr.status === 'SUSPENDED' ? (
                                                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-700 dark:text-rose-400"><XCircle className="h-4 w-4" aria-hidden /> Suspended</span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400"><CheckCircle className="h-4 w-4" aria-hidden /> Enrolled</span>
                                                        )}
                                                    </div>
                                                    <h3 className="text-lg font-black text-foreground">{enr.batch?.name}</h3>
                                                    <p className="mb-5 text-sm text-muted-ink">Instructor: {enr.batch?.teacher?.name}</p>

                                                    <div className="mt-auto space-y-2">
                                                        {enr.status === 'APPROVED' && enr.batch?.lastMeetingLink && (
                                                            <a href={enr.batch.lastMeetingLink} target="_blank" rel="noopener noreferrer" className="app-primary w-full">
                                                                <Video className="h-4 w-4" aria-hidden /> Join Live Session Now
                                                            </a>
                                                        )}
                                                        <button disabled={locked} className="app-secondary w-full">
                                                            {locked ? <Lock className="h-4 w-4" aria-hidden /> : <PlayCircle className="h-4 w-4" aria-hidden />}
                                                            {enr.status === 'PENDING' ? 'Access Restricted' : enr.status === 'SUSPENDED' ? 'Account Suspended' : 'Enter Classroom'}
                                                        </button>
                                                        {enr.status === 'APPROVED' && enr.batch?.teamChatUrl && (
                                                            <a href={enr.batch.teamChatUrl} target="_blank" rel="noopener noreferrer" className="app-secondary w-full">
                                                                <MessageSquare className="h-4 w-4" aria-hidden /> Open Batch Chat
                                                            </a>
                                                        )}
                                                        {enr.status === 'APPROVED' && enr.batch?.oneNoteUrl && (
                                                            <button onClick={() => setEmbeddedNotebook(enr.batch.oneNoteUrl)} className="app-secondary w-full">
                                                                <BookOpen className="h-4 w-4" aria-hidden /> Open Class Notebook
                                                            </button>
                                                        )}
                                                    </div>
                                                </article>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>

                            {liveClasses.length > 0 && (
                                <section aria-labelledby="upcoming-heading" className="space-y-3">
                                    <h2 id="upcoming-heading" className="font-display text-2xl font-semibold text-foreground">Upcoming Live Classes</h2>
                                    {liveClassRows('Join Meeting')}
                                </section>
                            )}
                        </>
                    )}

                    {activeTab === 'tests' && (!isPremium ? (
                        <PremiumFeatureNotice title="Full tests and homework are locked" description="Premium students receive assigned tests, detailed reports, timed mocks, and homework from their teacher." freeAlternative={<Link href="/free-preview" className={TEXT_LINK}>Try the free first-chapter mock instead</Link>} />
                    ) : (
                        <section className="space-y-4" aria-labelledby="tests-heading">
                            {heading('tests-heading', 'Tests & Homework')}
                            {assignedTests.length === 0 ? (
                                <EmptyState icon={ClipboardList} title="No tests or homework assigned yet." detail="New work from your teacher appears here with its time limit and due date." />
                            ) : (
                                <ul className={`${PANEL} divide-y divide-border-subtle`}>
                                    {assignedTests.map((assignment: any) => {
                                        const now = new Date();
                                        const opens = assignment.scheduledFor ? new Date(assignment.scheduledFor) : null;
                                        const closes = assignment.deadline ? new Date(assignment.deadline) : null;
                                        const isOpen = (!opens || now >= opens) && (!closes || now <= closes);
                                        const isExpired = closes && now > closes;
                                        return (
                                            <li key={assignment.id} className={ROW}>
                                                <div className="min-w-0">
                                                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                                                        <span className={TAG}>{assignment.kind === 'HOMEWORK' ? 'Homework' : 'Test'}</span>
                                                        {assignment.test?.templateType === 'MOCK_EXAM' && <span className={TAG}>Mock Exam</span>}
                                                        {isExpired && <span className={`${TAG} text-muted-ink`}>Expired</span>}
                                                    </div>
                                                    <h3 className="text-lg font-black text-foreground">{assignment.test?.title}</h3>
                                                    {assignment.instructions && <p className="mt-1 text-sm text-muted-ink">{assignment.instructions}</p>}
                                                    {Array.isArray(assignment.revisionChapters) && assignment.revisionChapters.length > 0 && (
                                                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                                                            <span className="font-bold text-muted-ink">Revise first</span>
                                                            {assignment.revisionChapters.slice(0, 3).map((chapter: { chapterId: string; name: string; items: number }) => (
                                                                <Link key={chapter.chapterId} href={`/student/revision/${chapter.chapterId}`} className="inline-flex min-h-8 items-center rounded-full border border-border-subtle bg-surface px-3 font-bold text-brand transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus">
                                                                    {chapter.name} ({chapter.items})
                                                                </Link>
                                                            ))}
                                                        </div>
                                                    )}
                                                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-ink tabular-nums">
                                                        <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden />{assignment.test?.duration} mins</span>
                                                        <span>{assignment.test?.totalMarks} marks</span>
                                                        {opens && <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden />Opens: {opens.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                                                        {closes && <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden />Due: {closes.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                                                    </div>
                                                </div>
                                                <div className="shrink-0">
                                                    {isExpired ? (
                                                        <span className="text-sm font-bold text-muted-ink">Closed</span>
                                                    ) : isOpen ? (
                                                        (assignment.test?.attempts?.length || 0) >= (assignment.maxAttempts || 1) ? (
                                                            <span className="inline-flex items-center gap-2 text-sm font-bold text-muted-ink">
                                                                <CheckCircle className="h-4 w-4" aria-hidden /> Max Attempts Reached
                                                            </span>
                                                        ) : (
                                                            <Link href={`/student/tests/${assignment.test?.id}/take`} className="app-secondary">
                                                                <PlayCircle className="h-4 w-4" aria-hidden /> {assignment.kind === 'HOMEWORK' ? 'Start Homework' : 'Start Test'}
                                                            </Link>
                                                        )
                                                    ) : (
                                                        <span className="inline-flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
                                                            <Lock className="h-4 w-4" aria-hidden /> Scheduled
                                                        </span>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    ))}

                    {activeTab === 'materials' && (!isPremium ? (
                        <PremiumFeatureNotice title="Full study material library is locked" description="Premium access unlocks teacher materials, downloads, revision packs, and the complete chapter library." freeAlternative={<Link href="/free-preview" className={TEXT_LINK}>Preview first-chapter practice and flashcards</Link>} />
                    ) : (
                        <section className="space-y-6" aria-labelledby="materials-heading">
                            {heading('materials-heading', 'Study Materials')}

                            {enrolledBatches?.some((e: any) => e.batch?.oneNoteUrl) && (
                                <div className="space-y-3">
                                    <h3 className={LABEL}>Class Notebooks</h3>
                                    <ul className={`${PANEL} divide-y divide-border-subtle`}>
                                        {enrolledBatches.filter((e: any) => e.batch?.oneNoteUrl).map((e: any) => (
                                            <li key={e.batch.id} className={ROW}>
                                                <div>
                                                    <p className="font-black text-foreground">{e.batch.name}</p>
                                                    <p className="text-sm text-muted-ink">OneNote Class Notebook</p>
                                                </div>
                                                <a href={e.batch.oneNoteUrl} target="_blank" rel="noopener noreferrer" className="app-secondary shrink-0">
                                                    <BookOpen className="h-4 w-4" aria-hidden /> Open Class Notebook
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <div className="space-y-3">
                                <h3 className={LABEL}>Files & Downloads</h3>
                                {materials.length === 0 ? (
                                    <EmptyState icon={FileText} title="No materials shared yet." />
                                ) : (
                                    <ul className={`${PANEL} divide-y divide-border-subtle`}>
                                        {materials.map((mat) => (
                                            <li key={mat.id} className="flex items-center justify-between gap-4 px-5 py-3 sm:px-6">
                                                <div className="flex min-w-0 items-center gap-3">
                                                    {mat.type === 'VIDEO' ? <PlayCircle className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden /> : <FileText className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden />}
                                                    <div className="min-w-0">
                                                        <p className="truncate font-bold text-foreground">{mat.title}</p>
                                                        <p className="text-sm text-muted-ink">{mat.type}{mat.isFree && <span className={`${TAG} ml-2`}>Free</span>}</p>
                                                    </div>
                                                </div>
                                                <button aria-label={`Download ${mat.title}`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-focus"><Download className="h-5 w-5" aria-hidden /></button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </section>
                    ))}

                    {activeTab === 'performance' && (!isPremium ? (
                        <PremiumFeatureNotice title="Performance analytics are a premium feature" description="Unlock mastery trends, topic-level feedback, and test analysis after subscribing." />
                    ) : (
                        <section className="space-y-6" aria-labelledby="performance-heading">
                            {heading('performance-heading', 'Performance & Analytics')}

                            {attempts.length === 0 ? (
                                <EmptyState icon={BarChart3} title="No data available yet. Complete a test or practice session!" action={<Link href="/student/practice" className="app-primary"><Target className="h-4 w-4" aria-hidden /> Practice Arena</Link>} />
                            ) : (
                                <>
                                    <PerformanceAnalytics attempts={attempts} />

                                    <div className="space-y-3">
                                        <h3 className="font-display text-xl font-semibold text-foreground">Recent Activity</h3>
                                        <ul className={`${PANEL} divide-y divide-border-subtle overflow-hidden`}>
                                            {attempts.map((attempt: any) => (
                                                <li key={attempt.id}>
                                                    <Link href={`/student/performance/${attempt.id}`} className="group grid gap-3 px-5 py-4 transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus sm:grid-cols-[minmax(0,1fr)_5rem_5rem_auto] sm:items-center sm:px-6">
                                                        <div className="min-w-0">
                                                            <p className="truncate font-black text-foreground">{attempt.test?.title || (attempt.isPracticeArena ? 'Practice Arena Session' : 'Untitled Test')}</p>
                                                            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-ink tabular-nums">
                                                                <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden /> Taken: {attempt.endTime ? new Date(attempt.endTime).toLocaleDateString('en-IN') : 'N/A'}</span>
                                                                <span className="font-bold text-emerald-700 dark:text-emerald-400">{attempt.status === 'SUBMITTED' ? 'Submitted' : attempt.status}</span>
                                                            </p>
                                                        </div>
                                                        <p className="text-sm text-muted-ink sm:text-right">Score <span className="block text-xl font-black text-foreground tabular-nums">{attempt.totalScore}</span></p>
                                                        <p className="text-sm text-muted-ink sm:text-right">Acc. <span className="block text-xl font-black text-foreground tabular-nums">
                                                            {attempt.totalCorrect + attempt.totalIncorrect > 0
                                                                ? Math.round((attempt.totalCorrect / (attempt.totalCorrect + attempt.totalIncorrect)) * 100)
                                                                : 0}%
                                                        </span></p>
                                                        <span className="inline-flex items-center gap-1 text-sm font-bold text-brand group-hover:underline">View Analytics<ChevronRight className="h-4 w-4" aria-hidden /></span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </>
                            )}
                        </section>
                    ))}

                    {activeTab === 'achieve' && (!isPremium ? (
                        <PremiumFeatureNotice title="Achievements and leaderboards are a premium feature" description="Unlock teacher-moderated challenges, badges, and improvement-based leaderboards." />
                    ) : (() => {
                        const last5 = attempts.slice(0, 5).reverse().map((a: any) => ({
                            name: a.isPracticeArena ? 'Practice' : (a.test?.title?.substring(0, 15) || 'Test'),
                            score: a.totalScore,
                        }));
                        const currentScore = last5.length > 0 ? last5[last5.length - 1].score : 0;
                        const gap = goal ? Math.max(0, goal.targetScore - currentScore) : null;
                        void gap;
                        return (
                        <section className="space-y-6" aria-labelledby="achieve-heading">
                            {heading('achieve-heading', 'Achieve: Target Tracker')}

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <LeaderboardRankSummary />
                                <PointsSummaryCard />
                            </div>
                            <BadgeCollection />

                            {!goal ? (
                                <div className={`${PANEL} max-w-md p-6`}>
                                    <h3 className="font-display text-xl font-semibold text-foreground">Set Your Dream Goal</h3>
                                    <p className="mb-5 mt-1 text-sm text-muted-ink">Define your target and let us chart your path to success.</p>
                                    <form onSubmit={handleSaveGoal} className="space-y-4">
                                        <div>
                                            <label htmlFor="goal-exam" className="mb-1 block text-sm font-bold text-foreground">Target Exam</label>
                                            <select
                                                id="goal-exam"
                                                value={goalFormExam}
                                                onChange={e => setGoalFormExam(e.target.value)}
                                                className="app-field"
                                                required
                                            >
                                                <option value="">Select exam...</option>
                                                <option value="NEET">NEET</option>
                                                <option value="Boards (Class 12)">Boards (Class 12)</option>
                                                <option value="Boards (Class 10)">Boards (Class 10)</option>
                                                <option value="KVPY">KVPY</option>
                                                <option value="Olympiad">Olympiad</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="goal-score" className="mb-1 block text-sm font-bold text-foreground">Target Score</label>
                                            <input
                                                id="goal-score"
                                                type="number"
                                                placeholder="e.g. 250"
                                                value={goalFormScore}
                                                onChange={e => setGoalFormScore(e.target.value)}
                                                className="app-field tabular-nums"
                                                required min={1}
                                            />
                                        </div>
                                        <button type="submit" disabled={isSavingGoal} className="app-primary w-full">
                                            {isSavingGoal ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Star className="h-4 w-4" aria-hidden />}
                                            Set My Goal
                                        </button>
                                    </form>
                                </div>
                            ) : (
                                <AchieveJourney goal={goal} attempts={attempts} progress={progress} />
                            )}
                        </section>
                        );
                    })())}

                    {activeTab === 'payments' && (
                        <section className="space-y-6" aria-labelledby="payments-heading">
                            {heading('payments-heading', 'Fee & Payments')}

                            <dl className={`${PANEL} grid grid-cols-2 divide-border-subtle md:grid-cols-4 md:divide-x`}>
                                {[
                                    { label: 'Total Fees', value: paymentSummary.totalAmount, tone: 'text-foreground' },
                                    { label: 'Total Paid', value: paymentSummary.totalPaid, tone: 'text-emerald-700 dark:text-emerald-400' },
                                    { label: 'Outstanding', value: paymentSummary.totalOutstanding, tone: 'text-amber-800 dark:text-amber-300' },
                                    { label: 'Overdue', value: paymentSummary.overdueAmount, tone: 'text-rose-700 dark:text-rose-400' },
                                ].map(({ label, value, tone }) => (
                                    <div key={label} className="px-5 py-4 sm:px-6">
                                        <dt className={LABEL}>{label}</dt>
                                        <dd className={`mt-1 text-2xl font-black tabular-nums ${tone}`}>₹ {Number(value || 0).toLocaleString('en-IN')}</dd>
                                    </div>
                                ))}
                            </dl>

                            {payingFee && (
                                <UpiPayDialog
                                    fee={payingFee}
                                    onClose={() => setPayingFee(null)}
                                    onReported={() => { setPayingFee(null); router.refresh(); }}
                                />
                            )}
                            {payments.length === 0 ? (
                                <EmptyState icon={CreditCard} title="No fee records yet." detail="Instalments appear here once your batch fees are set up." />
                            ) : (
                            <div className={`${PANEL} overflow-x-auto`}>
                                <table className="min-w-full divide-y divide-border-subtle text-left">
                                    <thead>
                                        <tr className="text-sm font-bold text-muted-ink">
                                            <th scope="col" className="px-6 py-3">Installment</th>
                                            <th scope="col" className="px-6 py-3">Due/Paid On</th>
                                            <th scope="col" className="px-6 py-3 text-right">Amount</th>
                                            <th scope="col" className="px-6 py-3 text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-subtle">
                                        {payments.map((p) => {
                                            const receiptNo = `REC-${p.id.slice(-6).toUpperCase()}`;
                                            const amt = Number(p.amount || 0);

                                            return (
                                                <tr key={p.id} className="align-top transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted">
                                                    <td className="whitespace-nowrap px-6 py-4">
                                                        <p className="text-sm font-bold text-foreground">{p.description}</p>
                                                        {p.status === 'PAID' && (
                                                            <p className="mt-1 flex items-center gap-2 text-xs text-muted-ink">
                                                                <span className="font-bold text-foreground tabular-nums">{receiptNo}</span>
                                                                <span>{p.paymentMode || 'N/A'}</span>
                                                            </p>
                                                        )}
                                                        <p className="mt-1 text-xs text-muted-ink">{p.enrollment?.batch?.name}</p>
                                                    </td>
                                                    <td className="whitespace-nowrap px-6 py-4 text-sm tabular-nums">
                                                        {p.status === 'PAID' ? (
                                                            <>
                                                                <p className="font-bold text-emerald-700 dark:text-emerald-400">Paid on</p>
                                                                <p className="text-muted-ink">{p.paidAt ? new Date(p.paidAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Date not recorded'}</p>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <p className="font-bold text-rose-700 dark:text-rose-400">Due</p>
                                                                <p className="text-muted-ink">{p.dueDate ? new Date(p.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No due date'}</p>
                                                            </>
                                                        )}
                                                    </td>
                                                    <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-black text-foreground tabular-nums">
                                                        ₹ {amt.toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="whitespace-nowrap px-6 py-4 text-right">
                                                        {p.status === 'PAID' || p.status?.toUpperCase() === 'PAID' ? (
                                                            <div className="flex flex-col items-end gap-1">
                                                                <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                                                                    <CheckCircle className="h-4 w-4" aria-hidden /> Paid
                                                                </span>
                                                                <button
                                                                    onClick={() => {
                                                                        setActivePaymentForPDF(p);
                                                                        setTimeout(() => {
                                                                            handleDownloadPDF('receipt-pdf-template', `Receipt_${p.id.slice(-6)}.pdf`);
                                                                            setTimeout(() => setActivePaymentForPDF(null), 1000);
                                                                        }, 100);
                                                                    }}
                                                                    className={`no-print min-h-8 text-sm ${TEXT_LINK}`}
                                                                >
                                                                    Download Receipt
                                                                </button>
                                                            </div>
                                                        ) : p.status === 'PENDING_VERIFICATION' ? (
                                                            <div className="flex flex-col items-end gap-1">
                                                                <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-800 dark:text-amber-300">
                                                                    <Clock className="h-4 w-4" aria-hidden /> Checking payment
                                                                </span>
                                                                <span className="text-sm text-muted-ink tabular-nums">UPI ref {p.transactionId}</span>
                                                                <button onClick={() => setPayingFee(p)} className={`min-h-8 text-sm ${TEXT_LINK}`}>
                                                                    Change reference
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button onClick={() => setPayingFee(p)} className="app-secondary">
                                                                Pay Now
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            )}
                        </section>
                    )}

                    {activeTab === 'profile' && (
                        <section className="space-y-6" aria-labelledby="profile-heading">
                            {heading('profile-heading', 'Profile Settings')}
                            <dl className={`${PANEL} grid max-w-2xl gap-x-6 gap-y-4 p-6 sm:grid-cols-2`}>
                                <div>
                                    <dt className={LABEL}>First Name</dt>
                                    <dd className="font-bold text-foreground">{(session?.user as any)?.firstName}</dd>
                                </div>
                                <div>
                                    <dt className={LABEL}>Last Name</dt>
                                    <dd className="font-bold text-foreground">{(session?.user as any)?.lastName}</dd>
                                </div>
                                <div>
                                    <dt className={LABEL}>Phone</dt>
                                    <dd className="font-bold text-foreground tabular-nums">{(session?.user as any)?.mobileNumber}</dd>
                                </div>
                                <div>
                                    <dt className={LABEL}>Class/Grade (Locked)</dt>
                                    <dd className="font-bold text-foreground">{(session?.user as any)?.class || 'Not set'}</dd>
                                </div>
                            </dl>

                            <div className={`${PANEL} max-w-2xl p-6`}>
                                <h3 className="mb-3 font-display text-xl font-semibold text-foreground">Privacy</h3>
                                <label className="flex cursor-pointer items-start gap-3">
                                    <input
                                        type="checkbox"
                                        checked={leaderboardOptIn}
                                        onChange={(e) => handleLeaderboardOptInChange(e.target.checked)}
                                        disabled={savingOptIn}
                                        className="mt-1 h-5 w-5 accent-[var(--brand)] disabled:opacity-50"
                                    />
                                    <span className="text-sm text-muted-ink">
                                        <span className="block font-bold text-foreground">Appear in your batch&apos;s leaderboard</span>
                                        Shown only if your teacher has turned the leaderboard on for your batch.
                                    </span>
                                </label>
                            </div>
                        </section>
                    )}

                </div>
            {/* OFF-SCREEN PDF TEMPLATE FOR STUDENT RECEIPTS (fixed light colours from receipt.css: html2canvas reads no oklch) */}
            <div style={{ position: 'absolute', left: '-9999px', top: 0, opacity: 0, pointerEvents: 'none', colorScheme: 'light' }}>
                <div id="receipt-pdf-template" className="w-[800px] p-12 font-sans" style={{ color: 'var(--receipt-black)', backgroundColor: 'var(--receipt-paper)' }}>
                    <div className="flex justify-between items-center border-b-4 pb-6 mb-8" style={{ borderBottomColor: 'var(--receipt-accent)' }}>
                        <img src="/logo.png" className="h-20 object-contain" alt="Logo" />
                        <div className="text-right">
                            <p className="text-3xl font-black" style={{ color: 'var(--receipt-ink)' }}>Sindhu&apos;s Mathswiz Classes</p>
                            <p className="text-sm font-bold mt-1" style={{ color: 'var(--receipt-faint)' }}>Official Fee Receipt</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-12 mb-10">
                        <div>
                            <p className="text-xs font-bold mb-1" style={{ color: 'var(--receipt-faint)' }}>Receipt No</p>
                            <p className="text-lg font-black" style={{ color: 'var(--receipt-amount)' }}>REC-{activePaymentForPDF?.id?.slice(-6).toUpperCase()}</p>
                        </div>
                        <div className="text-right">
                             <p className="text-xs font-bold mb-1" style={{ color: 'var(--receipt-faint)' }}>Payment Date</p>
                             <p className="text-lg font-bold" style={{ color: 'var(--receipt-ink)' }}>{activePaymentForPDF?.paymentDate ? new Date(activePaymentForPDF.paymentDate).toLocaleDateString('en-IN') : 'N/A'}</p>
                        </div>
                    </div>

                    <div className="rounded-3xl p-8 mb-10 border" style={{ backgroundColor: 'var(--receipt-panel)', borderColor: 'var(--receipt-rule-soft)' }}>
                        <div className="grid grid-cols-2 gap-8">
                            <div>
                                <p className="text-xs font-bold mb-2" style={{ color: 'var(--receipt-faint)' }}>Billed To</p>
                                <p className="text-xl font-black" style={{ color: 'var(--receipt-ink)' }}>{(session?.user as any)?.name || 'Student'}</p>
                                <p className="text-sm font-medium" style={{ color: 'var(--receipt-muted)' }}>ID: {(session?.user as any)?.id?.slice(-6).toUpperCase()}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-xs font-bold mb-2" style={{ color: 'var(--receipt-faint)' }}>Batch / Class</p>
                                <p className="text-xl font-black" style={{ color: 'var(--receipt-batch)' }}>{activePaymentForPDF?.enrollment?.batch?.name}</p>
                            </div>
                        </div>
                    </div>

                    <table className="w-full text-left border-collapse mb-12">
                        <thead>
                            <tr style={{ borderBottomColor: 'var(--receipt-rule)' }} className="border-b-2">
                                <th className="py-4 font-bold text-sm" style={{ color: 'var(--receipt-faint)' }}>Description</th>
                                <th className="py-4 font-bold text-sm text-right" style={{ color: 'var(--receipt-faint)' }}>Amount Paid</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td className="py-6 text-lg font-bold" style={{ color: 'var(--receipt-ink-2)' }}>{activePaymentForPDF?.description}</td>
                                <td className="py-6 text-2xl font-black text-right" style={{ color: 'var(--receipt-amount)' }}>₹ {activePaymentForPDF?.amount?.toLocaleString('en-IN')}</td>
                            </tr>
                        </tbody>
                    </table>

                    <div className="mt-20 pt-10 border-t flex justify-between items-end" style={{ borderTopColor: 'var(--receipt-rule-soft)' }}>
                        <div className="text-xs font-medium leading-relaxed" style={{ color: 'var(--receipt-faint)' }}>
                            <p>This is a system-generated document and does not require a physical signature.</p>
                            <p>For any queries, contact support@mathswiz.com</p>
                            <p className="mt-4 font-bold" style={{ color: 'var(--receipt-ink)' }}>© {new Date().getFullYear()} Sindhu&apos;s Mathswiz Classes</p>
                        </div>
                        <div className="text-center opacity-20 rotate-[-15deg]">
                            <div className="border-4 font-black text-4xl p-4 rounded-3xl" style={{ borderColor: 'var(--receipt-paid)', color: 'var(--receipt-paid)' }}>
                                Paid
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Embedded OneNote Modal Overlay */}
            {embeddedNotebook && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8" role="dialog" aria-modal="true" aria-labelledby="notebook-title">
                    <div className="absolute inset-0 bg-slate-950/70" onClick={() => setEmbeddedNotebook(null)}></div>
                    <div className="relative flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3">
                            <h2 id="notebook-title" className="flex items-center gap-2 font-display text-lg font-semibold text-foreground"><BookOpen className="h-5 w-5 text-muted-ink" aria-hidden /> Microsoft OneNote - Class Notebook</h2>
                            <button onClick={() => setEmbeddedNotebook(null)} aria-label="Close notebook" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-focus"><XCircle className="h-6 w-6" aria-hidden /></button>
                        </div>
                        <div className="flex-1 bg-surface-muted p-2 sm:p-4">
                            <div className="relative h-full w-full overflow-hidden rounded-2xl border border-border-subtle bg-surface">
                                <div className="absolute inset-0 z-0 flex items-center justify-center">
                                    <div className="flex flex-col items-center gap-3 text-muted-ink" role="status">
                                        <Loader2 className="h-8 w-8 text-brand motion-safe:animate-spin" aria-hidden />
                                        <p className="font-bold">Connecting to Microsoft Graph...</p>
                                    </div>
                                </div>
                                <iframe
                                    src={embeddedNotebook}
                                    title="Class notebook"
                                    className="relative z-10 h-full w-full bg-surface"
                                    allow="camera; microphone; display-capture; autoplay; clipboard-write; fullscreen"
                                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-downloads"
                                ></iframe>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </Screen>
    );
}
