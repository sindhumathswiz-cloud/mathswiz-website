'use client';

import Link from 'next/link';
import React, { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Printer, ArrowUpRight, Ban, RefreshCw, Users, CreditCard, Receipt, Tag, Plus, Bell, CheckCircle2, ChevronRight, Loader2, X, Check, DollarSign, ClipboardList, Calendar, Trash2, Edit2, BarChart3, Clock, Trophy, EyeOff, Eye, Swords, AlertTriangle } from 'lucide-react';
import { assignTestToBatchAction } from '@/actions/testActions';
import { assignFeeToStudentAction, assignCustomFeeToStudentAction, markPaymentPaidAction, deleteFeeStructureAction, updateFeeStructureAction, updatePaymentDueDateAction, suspendStudentAccessAction, reinstateStudentAccessAction } from '@/actions/feeActions';
import PrintLetterhead from '@/components/PrintLetterhead';
import './receipt-pdf.css';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Cell } from 'recharts';

// The batch screen's shared pieces: a quiet row button and an icon button, both with every state.
const SMALL_BTN = 'inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 text-sm font-bold text-foreground transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const ICON_BTN = 'inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

const CHALLENGE_METRIC_LABEL = {
    MOST_PRACTICE: 'Most practice questions',
    MASTERY_GAIN: 'Most mastery gained',
    POINTS_EARNED: 'Most points earned',
};

export default function ManageBatchClient({ batch, availableTests, initialAttempts }: { batch: any, availableTests: any[], initialAttempts: any[] }) {
    const { data: session } = useSession();
    const [activeTab, setActiveTab] = useState<'students' | 'fees' | 'ledger' | 'discounts' | 'assignments' | 'analytics' | 'leaderboard'>('students');

    // Server-fetched relations available directly on `batch`
    const [enrollments, setEnrollments] = useState<any[]>(batch.enrollments || []);
    const [leaderboardEnabled, setLeaderboardEnabled] = useState<boolean>(Boolean(batch.leaderboardEnabled));
    const [savingLeaderboardToggle, setSavingLeaderboardToggle] = useState(false);
    const [savingExclusionFor, setSavingExclusionFor] = useState<string | null>(null);
    const [challenges, setChallenges] = useState<any[]>([]);
    const [challengesLoaded, setChallengesLoaded] = useState(false);
    const [loadingChallenges, setLoadingChallenges] = useState(false);
    const [showChallengeForm, setShowChallengeForm] = useState(false);
    const [challengeForm, setChallengeForm] = useState({ title: '', metric: 'MOST_PRACTICE', startDate: '', endDate: '' });
    const [creatingChallenge, setCreatingChallenge] = useState(false);
    const [endingChallengeId, setEndingChallengeId] = useState<string | null>(null);
    const assignments = batch.assignments || [];
    const [attempts, setAttempts] = useState<any[]>(initialAttempts || []);

    const [feeStructures, setFeeStructures] = useState<any[]>([]);
    const [paymentLedger, setPaymentLedger] = useState<any[]>([]);
    const [activePaymentForPDF, setActivePaymentForPDF] = useState<any>(null);
    const [activeStudentForPDF, setActiveStudentForPDF] = useState<any>(null);

    const handleDownloadPDF = async (elementId: string, filename: string) => {
        const html2pdf = (await import('html2pdf.js')).default;
        const element = document.getElementById(elementId);
        if (!element) return;
        const opt = {
            margin:       10, // 10mm margin strictly applied
            filename:     filename,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, windowWidth: 800 }, // Lock width to prevent squishing
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        } as const;
        html2pdf().set(opt).from(element).save();
    };
    const [coupons, setCoupons] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Create Fee Structure form state
    const [showFeeForm, setShowFeeForm] = useState(false);
    const [editingFee, setEditingFee] = useState<any>(null); // Track fee being edited
    const [feeFormData, setFeeFormData] = useState<{name: string, totalAmount: string, installments: {amount: string, description: string, relativeDaysFromJoin: number}[]}>({ 
        name: '', totalAmount: '', installments: [{ amount: '', description: 'Installment 1', relativeDaysFromJoin: 0 }] 
    });
    
    // Coupons UI State
    const [showCouponForm, setShowCouponForm] = useState(false);
    const [couponCode, setCouponCode] = useState('');
    const [couponPct, setCouponPct] = useState('');
    const [couponAmt, setCouponAmt] = useState('');

    // Assignments UI State
    const [showAssignmentForm, setShowAssignmentForm] = useState(false);

    // Ledger Filters
    const [filterStart, setFilterStart] = useState('');
    const [filterEnd, setFilterEnd] = useState('');

    // Smart Fee & Custom Assignment State
    const [feeNumInstallments, setFeeNumInstallments] = useState('1');
    const [feeIntervalDays, setFeeIntervalDays] = useState('30');
    const [showCustomAssignModal, setShowCustomAssignModal] = useState(false);
    const [selectedEnrollmentForFee, setSelectedEnrollmentForFee] = useState<any>(null);
    const [customInstallments, setCustomInstallments] = useState<any[]>([]);
    
    // Mark Paid Modal State
    const [showMarkPaidModal, setShowMarkPaidModal] = useState(false);
    const [selectedPaymentForMark, setSelectedPaymentForMark] = useState<any>(null);
    const [markPaidData, setMarkPaidData] = useState({ paymentMode: 'UPI', paidAt: new Date().toISOString().split('T')[0] });

    // Ledger Tabs, Profile Drill-down & Printing
    const [activeTabFilter, setActiveTabFilter] = useState<'all' | 'suspended'>('all');
    const [selectedStudentForProfile, setSelectedStudentForProfile] = useState<any>(null);
    const [showStudentProfileModal, setShowStudentProfileModal] = useState<string | null>(null); // EnrollmentId

    // Analytics Filters
    const [selectedAnalyticsTest, setSelectedAnalyticsTest] = useState<string>('all');

    // Profile Modal Tabs
    const [activeProfileTab, setActiveProfileTab] = useState<'financial' | 'performance'>('financial');

    const fetchFeeStructures = useCallback(async () => {
        try {
            const res = await fetch('/api/teacher/fee-structures');
            if (res.ok) {
                const data = await res.json();
                setFeeStructures(data.feeStructures || []);
            }
        } catch (e) { console.error(e); }
    }, []);

    const fetchLedger = useCallback(async () => {
        try {
            const res = await fetch('/api/teacher/payments/ledger');
            if (res.ok) {
                const data = await res.json();
                setPaymentLedger((data.payments || []).filter((p: any) => p.enrollment?.batch?.id === batch.id));
            }
        } catch (e) { console.error(e); }
    }, [batch.id]);

    const fetchCoupons = useCallback(async () => {
        try {
            const res = await fetch('/api/teacher/coupons');
            if (res.ok) {
                const data = await res.json();
                setCoupons(data.coupons || []);
            }
        } catch (e) { console.error(e); }
    }, []);

    const fetchData = useCallback(async () => {
        setLoading(true);
        await Promise.all([fetchFeeStructures(), fetchLedger(), fetchCoupons()]);
        setLoading(false);
    }, [fetchFeeStructures, fetchLedger, fetchCoupons]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        setAttempts(initialAttempts || []);
    }, [initialAttempts]);

    const sendReminder = async (recordId: string) => {
        const res = await fetch('/api/teacher/payments/remind', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paymentId: recordId })
        });
        if (res.ok) toast.success('Reminder sent successfully!');
        else toast.error('Failed to send reminder');
    };

    const markPaidManually = async (recordId: string) => {
        const res = await fetch('/api/teacher/payments/manual', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paymentId: recordId, recordedMode: 'CASH' })
        });
        if (res.ok) {
            toast.success('Payment recorded!');
            fetchLedger();
        } else toast.error('Failed to record payment');
    };

    const handleCreateFeeStructure = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const sum = feeFormData.installments.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
            const total = parseFloat(feeFormData.totalAmount);

            if (Math.abs(sum - total) > 0.01) {
                alert(`STRICT VALIDATION: Installment sum (₹${sum}) must equal Total Amount (₹${total})!`);
                return;
            }

            const installmentsToSave = feeFormData.installments.map((inst, idx) => ({
                amount: parseFloat(inst.amount),
                description: inst.description || `Installment ${idx + 1}`,
                relativeDaysFromJoin: inst.relativeDaysFromJoin || (idx * 30) // Fallback if manually added
            }));

            if (editingFee) {
                await updateFeeStructureAction(editingFee.id, {
                    name: feeFormData.name,
                    totalAmount: total,
                    installments: installmentsToSave
                });
                toast.success('Fee Structure updated!');
            } else {
                const res = await fetch('/api/teacher/fee-structures', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: feeFormData.name,
                        totalAmount: total,
                        installments: installmentsToSave
                    })
                });
                if (!res.ok) throw new Error('Failed to create structure');
                toast.success('Fee Structure saved!');
            }
            setShowFeeForm(false);
            setEditingFee(null);
            fetchData();
        } catch (err: any) {
            toast.error(err.message || 'Error saving fee structure');
        }
    };

    const autoGenerateInstallments = () => {
        const total = parseFloat(feeFormData.totalAmount) || 0;
        const num = parseInt(feeNumInstallments) || 1;
        const interval = parseInt(feeIntervalDays) || 30;

        const baseAmount = Math.floor(total / num);
        const remainder = total % num;

        const generated = Array.from({ length: num }).map((_, i) => ({
            amount: (i === 0 ? baseAmount + remainder : baseAmount).toString(),
            description: `Installment ${i + 1}`,
            relativeDaysFromJoin: (i * interval)
        }));

        setFeeFormData({ ...feeFormData, installments: generated });
    };

    const handleEditFee = (fee: any) => {
        setEditingFee(fee);
        setFeeFormData({
            name: fee.name,
            totalAmount: fee.totalAmount.toString(),
            installments: fee.installments.map((inst: any, idx: number) => ({
                amount: inst.amount.toString(),
                description: inst.description || `Installment ${idx + 1}`,
                relativeDaysFromJoin: inst.relativeDaysFromJoin || (idx * 30)
            }))
        });
        setFeeNumInstallments(fee.installments.length.toString());
        setShowFeeForm(true);
    };

    const handleCreateCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        const res = await fetch('/api/teacher/coupons', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: couponCode, discountPct: couponPct, discountAmt: couponAmt, batchId: batch.id })
        });
        if (res.ok) {
            toast.success('Coupon created!');
            fetchCoupons();
            setShowCouponForm(false);
            setCouponCode(''); setCouponPct(''); setCouponAmt('');
        } else toast.error('Failed to create coupon');
    };

    const handleAssignTest = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        formData.append("batchId", batch.id);

        try {
            await assignTestToBatchAction(formData);
            toast.success("Test assigned to batch successfully!");
            setShowAssignmentForm(false);
        } catch (err: any) {
            toast.error(err.message || "Failed to assign test");
        }
    };

    const handleToggleLeaderboard = async (value: boolean) => {
        setLeaderboardEnabled(value);
        setSavingLeaderboardToggle(true);
        try {
            const res = await fetch(`/api/teacher/batches/${batch.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ leaderboardEnabled: value }),
            });
            if (!res.ok) {
                setLeaderboardEnabled(!value);
                toast.error('Could not update the leaderboard setting');
            } else {
                toast.success(value ? 'Leaderboard enabled for this batch' : 'Leaderboard disabled for this batch');
            }
        } catch {
            setLeaderboardEnabled(!value);
            toast.error('Could not update the leaderboard setting');
        } finally {
            setSavingLeaderboardToggle(false);
        }
    };

    const handleToggleExclusion = async (studentId: string, excludedFromRankings: boolean) => {
        setSavingExclusionFor(studentId);
        try {
            const res = await fetch(`/api/teacher/batches/${batch.id}/rankings-moderation`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId, excludedFromRankings }),
            });
            if (!res.ok) {
                toast.error('Could not update this student\'s ranking visibility');
                return;
            }
            setEnrollments((prev) => prev.map((e: any) => (e.studentId === studentId ? { ...e, excludedFromRankings } : e)));
        } catch {
            toast.error('Could not update this student\'s ranking visibility');
        } finally {
            setSavingExclusionFor(null);
        }
    };

    const fetchChallenges = useCallback(async () => {
        setLoadingChallenges(true);
        try {
            const res = await fetch(`/api/teacher/batches/${batch.id}/challenges`);
            if (res.ok) {
                const data = await res.json();
                setChallenges(data.challenges || []);
            }
        } catch {
            // leave the previous list in place on a transient failure
        } finally {
            setLoadingChallenges(false);
            setChallengesLoaded(true);
        }
    }, [batch.id]);

    useEffect(() => {
        if (activeTab === 'leaderboard' && !challengesLoaded) {
            fetchChallenges();
        }
    }, [activeTab, challengesLoaded, fetchChallenges]);

    const handleCreateChallenge = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreatingChallenge(true);
        try {
            const res = await fetch(`/api/teacher/batches/${batch.id}/challenges`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(challengeForm),
            });
            const data = await res.json();
            if (!res.ok) {
                toast.error(data.error || 'Could not create the challenge');
                return;
            }
            toast.success('Challenge created!');
            setShowChallengeForm(false);
            setChallengeForm({ title: '', metric: 'MOST_PRACTICE', startDate: '', endDate: '' });
            fetchChallenges();
        } catch {
            toast.error('Could not create the challenge');
        } finally {
            setCreatingChallenge(false);
        }
    };

    const handleEndChallenge = async (challengeId: string) => {
        setEndingChallengeId(challengeId);
        try {
            const res = await fetch(`/api/teacher/batches/${batch.id}/challenges/${challengeId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'ENDED' }),
            });
            if (!res.ok) {
                toast.error('Could not end the challenge');
                return;
            }
            toast.success('Challenge ended');
            fetchChallenges();
        } catch {
            toast.error('Could not end the challenge');
        } finally {
            setEndingChallengeId(null);
        }
    };

    // Dynamic Overdue Logic & Filtering (Task 17 Refinement)
    const now = new Date();
    const processedLedger = paymentLedger.map(p => {
        const isOverdue = p.status === 'UPCOMING' && p.dueDate && new Date(p.dueDate) < now;
        return { ...p, displayStatus: isOverdue ? 'UNPAID' : p.status };
    });

    const filteredLedger = processedLedger.filter(p => {
        return true;
        if (!p.dueDate) return true;
        const d = new Date(p.dueDate);
        if (filterStart && d < new Date(filterStart)) return false;
        if (filterEnd && d > new Date(filterEnd)) return false;
        return true;
    });

    const totalPaid = filteredLedger.filter(p => p.displayStatus === 'PAID').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const totalUpcoming = filteredLedger.filter(p => p.displayStatus === 'UPCOMING').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const totalUnpaid = filteredLedger.filter(p => p.displayStatus === 'UNPAID').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    return (
        <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-7xl">
                {/* Breadcrumb */}
                <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm font-bold text-muted-ink print:hidden">
                    <Link href="/teacher/dashboard" className="rounded-md text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Dashboard</Link>
                    <ChevronRight className="h-4 w-4" aria-hidden />
                    <span className="text-foreground">{batch.name || 'Batch Management'}</span>
                </nav>

                {/* Page header: the batch, its join code and its size */}
                <header className="mb-6 print:hidden">
                    <h1 className="font-display text-3xl font-semibold text-foreground">{batch.name}</h1>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                        <span className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-1.5">
                            <span className="font-bold text-muted-ink">Code</span>
                            <span className="font-mono font-bold text-foreground">{batch.code}</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                navigator.clipboard.writeText(batch.code);
                                toast.success("Batch code copied!");
                            }}
                            className="min-h-10 rounded-xl px-2 font-bold text-brand underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                            Copy Code
                        </button>
                        <span className="font-bold tabular-nums text-muted-ink">{enrollments.length} students enrolled</span>
                    </div>
                </header>

                {/* Navigation Tabs */}
                <div role="tablist" aria-label="Batch sections" className="dashboard-tabs mb-8 print:hidden">
                    {[
                        { id: 'students', label: 'Students', icon: Users },
                        { id: 'fees', label: 'Fee Structures', icon: CreditCard },
                        { id: 'ledger', label: 'Payment Ledger', icon: Receipt },
                        { id: 'discounts', label: 'Discounts', icon: Tag },
                        { id: 'assignments', label: 'Assignments', icon: ClipboardList },
                        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                        { id: 'leaderboard', label: 'Leaderboard', icon: Trophy }
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`dashboard-tab inline-flex items-center gap-2 active:bg-border-subtle ${activeTab === tab.id ? 'dashboard-tab-active' : ''}`}
                        >
                            <tab.icon className="h-4 w-4" aria-hidden /> {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content Panel */}
                <div className="min-h-[500px]">

                    {/* STUDENTS TAB */}
                    {activeTab === 'students' && (() => {
                        const activeStudents = enrollments.filter((e: any) => e.status === 'APPROVED');
                        const suspendedStudents = enrollments.filter((e: any) => e.status === 'SUSPENDED');

                        return (
                            <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="font-display text-xl font-semibold text-foreground">Batch Roster</h2>
                                </div>

                                {activeStudents.length === 0 && suspendedStudents.length === 0 ? (
                                    <div className="dashboard-empty">
                                        <Users className="mx-auto mb-3 h-8 w-8" aria-hidden />
                                        <p className="font-bold">No students enrolled or suspended yet.</p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-10">
                                        {/* SECTION 1: ACTIVE STUDENTS */}
                                        {activeStudents.length > 0 && (
                                            <div>
                                                <h3 className="mb-3 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                                                                                                        Active Students ({activeStudents.length})
                                                </h3>
                                                <div className="overflow-x-auto rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                                                    <table className="min-w-full divide-y divide-border-subtle">
                                                        <thead className="bg-surface-muted">
                                                            <tr>
                                                                <th className="px-6 py-3 text-left text-xs font-bold text-muted-ink">Student</th>
                                                                <th className="px-6 py-3 text-left text-xs font-bold text-muted-ink">Fee Structure</th>
                                                                <th className="px-6 py-3 text-right text-xs font-bold text-muted-ink">Management</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="bg-surface divide-y divide-border-subtle">
                                                            {activeStudents.map((enr: any) => (
                                                                <tr key={enr.id} className="hover:bg-gray-50/50 transition">
                                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                                        <div className="flex items-center gap-3">
                                                                            <div className="w-9 h-9 rounded-full bg-indigo-100 text-brand flex items-center justify-center font-black text-xs border border-indigo-200">
                                                                                {enr.student?.firstName?.[0] || '?'}{enr.student?.lastName?.[0] || '?'}
                                                                            </div>
                                                                            <div>
                                                                                <button 
                                                                                    onClick={() => {
                                                                                        setSelectedStudentForProfile(enr.student);
                                                                                        setActiveProfileTab('financial');
                                                                                        setShowStudentProfileModal(enr.id);
                                                                                    }}
                                                                                    className="font-bold text-foreground hover:text-indigo-600 transition block text-sm text-left"
                                                                                >
                                                                                    {enr.student?.firstName} {enr.student?.lastName}
                                                                                </button>
                                                                                <p className="text-sm text-muted-ink">{enr.student?.email}</p>
                                                                                <p className="text-sm text-muted-ink">{enr.student?.phone || "No Phone"}</p>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                                        {enr.feeStructure?.name ? (
                                                                            <span className="font-bold text-foreground bg-surface-muted px-2 py-1 rounded-md text-xs">{enr.feeStructure.name}</span>
                                                                        ) : (
                                                                            <span className="text-gray-300 italic text-xs">Unassigned</span>
                                                                        )}
                                                                    </td>
                                                                    <td className="px-6 py-4 whitespace-nowrap text-right">
                                                                        <div className="flex items-center gap-2 justify-end">
                                                                            <form action={async (formData) => {
                                                                                const feeId = formData.get('feeStructureId') as string;
                                                                                if (!feeId) return;
                                                                                try {
                                                                                    await assignFeeToStudentAction(formData);
                                                                                    toast.success('Fee assigned!');
                                                                                    window.location.reload();
                                                                                } catch (err: any) { toast.error(err.message); }
                                                                            }} className="flex items-center gap-2">
                                                                                <input type="hidden" name="enrollmentId" value={enr.id} />
                                                                                <select name="feeStructureId" aria-label="Fee structure" className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface px-2 text-sm font-bold text-foreground">
                                                                                    <option value="">Quick Assign Fee</option>
                                                                                    {feeStructures.map(fs => <option key={fs.id} value={fs.id}>{fs.name}</option>)}
                                                                                </select>
                                                                                <button type="submit" className={SMALL_BTN}>Assign</button>
                                                                            </form>
                                                                            <div className="h-4 w-[1px] bg-gray-200 mx-1" />
                                                                            <button 
                                                                                onClick={() => { 
                                                                                    setSelectedStudentForProfile(enr.student); 
                                                                                    setActiveProfileTab('performance');
                                                                                    setShowStudentProfileModal(enr.id); 
                                                                                }} 
                                                                                className={ICON_BTN} 
                                                                                title="View Progress Analytics" aria-label="View Progress Analytics"
                                                                            >
                                                                                <BarChart3 className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <div className="h-4 w-[1px] bg-gray-200 mx-1" />
                                                                            <button onClick={() => { setSelectedEnrollmentForFee(enr); setCustomInstallments(enr.feeStructure?.installments || []); setShowCustomAssignModal(true); }} className={ICON_BTN} title="Manual Override" aria-label="Manual Override"><Edit2 className="w-3.5 h-3.5" /></button>
                                                                            <button 
                                                                                onClick={async () => {
                                                                                    if(confirm('Suspend student access?')) {
                                                                                        await suspendStudentAccessAction(enr.id);
                                                                                        toast.success('Student suspended');
                                                                                        window.location.reload();
                                                                                    }
                                                                                }}
                                                                                className={`${ICON_BTN} hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10 dark:hover:text-red-300`}
                                                                                title="Suspend Access" aria-label="Suspend Access"
                                                                            >
                                                                                <Ban className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}

                                        {/* SECTION 2: SUSPENDED STUDENTS */}
                                        {suspendedStudents.length > 0 && (
                                            <div>
                                                <h3 className="mb-3 text-sm font-bold text-red-700 dark:text-red-300">
                                                    Suspended Enrollments ({suspendedStudents.length})
                                                </h3>
                                                <div className="overflow-hidden rounded-3xl border border-red-200 bg-surface shadow-[var(--shadow-card)] dark:border-red-500/30">
                                                    <div className="divide-y divide-red-100">
                                                        {suspendedStudents.map((enr: any) => (
                                                            <div key={enr.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="w-9 h-9 rounded-full bg-red-100 text-red-700 flex items-center justify-center font-black text-xs border border-red-200">
                                                                        {enr.student?.firstName?.[0] || '?'}{enr.student?.lastName?.[0] || '?'}
                                                                    </div>
                                                                    <div>
                                                                        <button 
                                                                            onClick={() => setShowStudentProfileModal(enr.id)}
                                                                            className="font-bold text-foreground hover:text-red-600 transition block text-sm text-left"
                                                                        >
                                                                            {enr.student?.firstName} {enr.student?.lastName}
                                                                        </button>
                                                                        <p className="text-sm font-bold text-red-700 dark:text-red-300">Access Revoked (Overdue Fees)</p>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    <button 
                                                                        onClick={() => setShowStudentProfileModal(enr.id)}
                                                                        className={SMALL_BTN}
                                                                    >
                                                                        View Statement
                                                                    </button>
                                                                    <button 
                                                                        onClick={async () => {
                                                                            if(confirm('Reinstate access?')) {
                                                                                await reinstateStudentAccessAction(enr.id);
                                                                                toast.success('Access reinstated');
                                                                                window.location.reload();
                                                                            }
                                                                        }}
                                                                        className={`${SMALL_BTN} text-emerald-800 dark:text-emerald-300`}
                                                                    >
                                                                        Revoke Suspension
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {/* LEADERBOARD TAB */}
                    {activeTab === 'leaderboard' && (() => {
                        const activeStudents = enrollments.filter((e: any) => e.status === 'APPROVED');
                        return (
                            <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="font-display text-xl font-semibold text-foreground">Batch Leaderboard</h2>
                                </div>

                                <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
                                    <div>
                                        <p className="font-bold text-foreground">Leaderboard for this batch</p>
                                        <p className="text-sm text-muted-ink mt-1">Students who opt in appear ranked by accuracy, improvement, consistency, and effort, not raw marks.</p>
                                    </div>
                                    <button
                                        onClick={() => handleToggleLeaderboard(!leaderboardEnabled)}
                                        disabled={savingLeaderboardToggle}
                                        aria-pressed={leaderboardEnabled}
                                        className={leaderboardEnabled ? 'app-secondary bg-foreground text-background hover:bg-foreground/90' : 'app-secondary'}
                                    >
                                        {leaderboardEnabled ? 'Enabled: Turn Off' : 'Turn On'}
                                    </button>
                                </div>

                                <h3 className="font-bold text-sm text-muted-ink mb-4">Ranking visibility per student</h3>
                                {activeStudents.length === 0 ? (
                                    <div className="text-center py-16 border-2 border-dashed border-border-subtle rounded-2xl">
                                        <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                        <p className="text-muted-ink font-medium">No active students yet.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-border-subtle divide-y divide-border-subtle bg-surface">
                                        {activeStudents.map((enr: any) => (
                                            <div key={enr.id} className="p-4 flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-indigo-100 text-brand flex items-center justify-center font-black text-xs border border-indigo-200">
                                                        {enr.student?.firstName?.[0] || '?'}{enr.student?.lastName?.[0] || '?'}
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-foreground text-sm">{enr.student?.firstName} {enr.student?.lastName}</p>
                                                        {enr.excludedFromRankings && (
                                                            <p className="text-xs text-rose-600 font-bold tracking-tight">Hidden from rankings</p>
                                                        )}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleToggleExclusion(enr.studentId, !enr.excludedFromRankings)}
                                                    disabled={savingExclusionFor === enr.studentId}
                                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition disabled:opacity-50 ${
                                                        enr.excludedFromRankings ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-surface-muted text-muted-ink hover:bg-surface-muted'
                                                    }`}
                                                    title={enr.excludedFromRankings ? 'Restore to rankings' : 'Hide from rankings'}
                                                >
                                                    {enr.excludedFromRankings ? <><EyeOff className="w-3.5 h-3.5" /> Hidden</> : <><Eye className="w-3.5 h-3.5" /> Visible</>}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="flex justify-between items-center mt-10 mb-4">
                                    <h3 className="font-bold text-sm text-muted-ink flex items-center gap-2"><Swords className="w-4 h-4" /> Class challenge</h3>
                                    {!challenges.some((c: any) => c.status === 'ACTIVE') && (
                                        <button
                                            onClick={() => setShowChallengeForm(true)}
                                            className="flex items-center gap-2 bg-indigo-50 text-brand px-4 py-2 rounded-lg font-medium hover:bg-indigo-100 transition text-sm"
                                        >
                                            <Plus className="w-4 h-4" /> New Challenge
                                        </button>
                                    )}
                                </div>

                                {loadingChallenges ? (
                                    <div className="flex items-center justify-center py-10">
                                        <Loader2 className="w-6 h-6 animate-spin text-indigo-500 motion-reduce:animate-none" />
                                    </div>
                                ) : challenges.length === 0 ? (
                                    <div className="text-center py-16 border-2 border-dashed border-border-subtle rounded-2xl">
                                        <Swords className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                        <p className="text-muted-ink font-medium">No challenges yet for this batch.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {challenges.map((c: any) => (
                                            <div key={c.id} className="rounded-xl border border-border-subtle bg-surface p-5">
                                                <div className="flex justify-between items-start mb-3">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="font-bold text-foreground">{c.title}</p>
                                                            <span className={`text-xs font-black px-2 py-0.5 rounded-full ${
                                                                c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : c.status === 'ENDED' ? 'bg-surface-muted text-muted-ink' : 'bg-rose-100 text-rose-600'
                                                            }`}>{c.status}</span>
                                                        </div>
                                                        <p className="mt-1 text-sm text-muted-ink">
                                                            {CHALLENGE_METRIC_LABEL[c.metric as keyof typeof CHALLENGE_METRIC_LABEL]}, {new Date(c.startDate).toLocaleDateString('en-IN')} to {new Date(c.endDate).toLocaleDateString('en-IN')}
                                                        </p>
                                                    </div>
                                                    {c.status === 'ACTIVE' && (
                                                        <button
                                                            onClick={() => handleEndChallenge(c.id)}
                                                            disabled={endingChallengeId === c.id}
                                                            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
                                                        >
                                                            {endingChallengeId === c.id ? 'Ending…' : 'End Challenge'}
                                                        </button>
                                                    )}
                                                </div>
                                                {c.ranking.length === 0 ? (
                                                    <p className="text-xs text-muted-ink">No activity yet.</p>
                                                ) : (
                                                    <div className="space-y-1">
                                                        {c.ranking.slice(0, 5).map((entry: any) => (
                                                            <div key={entry.userId} className="flex items-center justify-between text-sm py-1">
                                                                <span className="text-foreground">#{entry.rank} {entry.name}</span>
                                                                <span className="font-bold text-foreground">{entry.value}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {/* FEE STRUCTURES TAB */}
                    {activeTab === 'fees' && (
                        <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="font-display text-xl font-semibold text-foreground">Fee Structures</h2>
                                <button 
                                    onClick={() => { setEditingFee(null); setFeeFormData({name: '', totalAmount: '', installments: [{ amount: '', description: 'Installment 1', relativeDaysFromJoin: 0 }] }); setShowFeeForm(true); }}
                                    className="app-primary"
                                >
                                    <Plus className="w-4 h-4" /> Create Structure
                                </button>
                            </div>

                            {/* Fee structures grid below */}

                            {feeStructures.length === 0 && !showFeeForm ? (
                                <div className="text-center py-16 border-2 border-dashed border-border-subtle rounded-2xl">
                                    <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                    <p className="text-muted-ink font-medium">No fee structures created yet</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {feeStructures.map((fs: any) => (
                                        <div key={fs.id} className="border border-border-subtle rounded-2xl p-6 hover:shadow-md transition relative group">
                                            <div className="absolute top-4 right-4 flex gap-2">
                                                <button 
                                                    onClick={() => handleEditFee(fs)}
                                                    className="p-1.5 text-muted-ink hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                                                    title="Edit Plan"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={async () => {
                                                        if (!window.confirm(`Delete "${fs.name}"? This cannot be undone.`)) return;
                                                        try {
                                                            await deleteFeeStructureAction(fs.id);
                                                            setFeeStructures(prev => prev.filter(f => f.id !== fs.id));
                                                            toast.success('Fee structure deleted.');
                                                        } catch (err: any) {
                                                            toast.error(err.message || 'Failed to delete.');
                                                        }
                                                    }}
                                                    className="p-1.5 text-muted-ink hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                    title="Delete Plan"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <h3 className="font-bold text-foreground mb-1 pr-8">{fs.name}</h3>
                                            <p className="text-3xl font-black text-emerald-600 mb-2">₹ {fs.totalAmount.toLocaleString('en-IN')}</p>
                                            <div className="space-y-1 mb-4">
                                                {Array.isArray(fs.installments) && fs.installments.map((inst: any, i: number) => (
                                                    <div key={i} className="flex justify-between text-xs text-muted-ink bg-surface-muted px-3 py-1.5 rounded-lg">
                                                        <span>{inst.description}</span>
                                                        <div className="flex items-center gap-3 text-right">
                                                            <span className="font-bold">₹{inst.amount?.toLocaleString('en-IN')}</span>
                                                            <span className="text-muted-ink">+{inst.relativeDaysFromJoin || 0}d</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* PAYMENT LEDGER TAB */}
                    {activeTab === 'ledger' && (
                        <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                            <div className="flex justify-between items-center mb-6 print:hidden">
                                <div className="flex gap-4 items-center">
                                    <h2 className="font-display text-xl font-semibold text-foreground">Payment Ledger</h2>
                                    <div className="flex bg-surface-muted p-1 rounded-xl">
                                        <button onClick={() => setActiveTabFilter('all')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${activeTabFilter === 'all' ? 'bg-surface text-foreground shadow-sm' : 'text-muted-ink hover:text-gray-700'}`}>All Payments</button>
                                        <button onClick={() => setActiveTabFilter('suspended')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 ${activeTabFilter === 'suspended' ? 'bg-red-600 text-white shadow-sm' : 'text-red-600 hover:bg-red-50'}`}>
                                            <Ban className="w-3 h-3" /> Suspended Students
                                        </button>
                                    </div>
                                </div>
                                <div className="flex gap-2 items-center">
                                    <div className="flex gap-1 items-center bg-surface border border-border-subtle rounded-lg px-2 py-1">
                                        <label className="text-xs font-bold text-muted-ink">From</label>
                                        <input type="date" value={filterStart} onChange={e => setFilterStart(e.target.value)} className="text-xs focus:outline-none" />
                                        <label className="text-xs font-bold text-muted-ink ml-2">To</label>
                                        <input type="date" value={filterEnd} onChange={e => setFilterEnd(e.target.value)} className="text-xs focus:outline-none" />
                                    </div>
                                    <button type="button" onClick={() => window.print()} className="app-secondary">
                                        <Printer className="w-4 h-4" /> Quick Print View
                                    </button>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-3 gap-4 mb-6">
                                {[
                                    { label: 'Total Paid', val: totalPaid, color: 'emerald' },
                                    { label: 'Total Upcoming', val: totalUpcoming, color: 'blue' },
                                    { label: 'Total Unpaid', val: totalUnpaid, color: 'red' }
                                ].map(s => (
                                    <div key={s.label} className={`p-4 rounded-xl border text-center ${s.color === 'emerald' ? 'bg-emerald-50 border-emerald-200' : s.color === 'blue' ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'}`}>
                                        <p className={`text-2xl font-black ${s.color === 'emerald' ? 'text-emerald-700' : s.color === 'blue' ? 'text-blue-700' : 'text-red-700'}`}>
                                            ₹ {s.val.toLocaleString('en-IN')}
                                        </p>
                                        <p className={`text-xs font-bold ${s.color === 'emerald' ? 'text-emerald-600' : s.color === 'blue' ? 'text-blue-600' : 'text-red-600'}`}>{s.label}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="overflow-hidden rounded-xl border border-border-subtle">
                                <table className="min-w-full divide-y divide-border-subtle">
                                    <thead className="bg-surface-muted">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-muted-ink">Student</th>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-muted-ink">Amount</th>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-muted-ink">Status</th>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-muted-ink">Due Date</th>
                                            <th className="px-6 py-3 text-right text-xs font-semibold text-muted-ink">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-surface divide-y divide-border-subtle">
                                        {paymentLedger.filter(row => {
                                            if (activeTabFilter === 'suspended') return row.enrollment?.status === 'SUSPENDED';
                                            return true;
                                        }).map((row: any) => (
                                            <tr key={row.id} className="hover:bg-surface-muted transition">
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-foreground">
                                                    <button 
                                                        onClick={() => { setSelectedStudentForProfile(row.enrollment?.student); setShowStudentProfileModal(row.enrollmentId); }}
                                                        className="hover:text-indigo-600 hover:underline text-left"
                                                    >
                                                        <span className="font-bold flex items-center gap-2">
                                                        {row.enrollment?.student?.firstName} {row.enrollment?.student?.lastName}
                                                        {row.enrollment?.status === 'SUSPENDED' && (
                                                            <span className="text-xs bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-black tracking-tighter border border-rose-200">Suspended</span>
                                                        )}
                                                    </span>
                                                    </button>
                                                    <div className="text-xs text-muted-ink mt-0.5">{row.description}</div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-foreground">₹ {row.amount?.toLocaleString('en-IN')}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                                    {row.status === 'PAID' || row.status?.toUpperCase() === 'PAID' ? (
                                                        <div className="flex flex-col gap-1">
                                                            <span className="bg-green-100 text-green-800 text-xs font-black px-2 py-1 rounded-lg border border-green-300 w-max flex items-center gap-1">
                                                                <CheckCircle2 className="w-3 h-3" /> PAID
                                                            </span>
                                                            <div className="text-xs text-muted-ink font-bold leading-tight">
                                                                {row.paymentMode} • {row.paidAt ? new Date(row.paidAt).toLocaleDateString('en-IN') : 'N/A'}
                                                            </div>
                                                            <div className="text-xs font-black text-indigo-500 flex items-center gap-1">
                                                                REC-{row.id.slice(-6).toUpperCase()}
                                                                <button 
                                                                    onClick={() => { setActivePaymentForPDF(row); setTimeout(() => { handleDownloadPDF('receipt-pdf-template', `Receipt_${row.id.slice(-6)}.pdf`); setTimeout(() => setActivePaymentForPDF(null), 1000); }, 200); }}
                                                                    className="text-brand hover:text-indigo-800 underline ml-2"
                                                                >
                                                                    Download
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : row.status === 'PENDING_VERIFICATION' ? (
                                                        <div className="flex flex-col gap-1">
                                                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 w-max">TO CONFIRM</span>
                                                            <div className="text-xs text-muted-ink font-bold leading-tight">Student paid by UPI · ref <span className="font-mono">{row.transactionId}</span></div>
                                                        </div>
                                                    ) : (() => {
                                                        // Past its due date and still unpaid: show it as overdue (UNPAID), as the totals above do.
                                                        const shown = row.status === 'UPCOMING' && row.dueDate && new Date(row.dueDate) < now ? 'UNPAID' : row.status;
                                                        return (
                                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${shown === 'UPCOMING' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
                                                                {shown}
                                                            </span>
                                                        );
                                                    })()}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-ink">
                                                    {row.dueDate ? new Date(row.dueDate).toLocaleDateString('en-IN') : '—'}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {(row.status !== 'PAID' && row.status?.toUpperCase() !== 'PAID') && (
                                                            <>
                                                                <button onClick={() => sendReminder(row.id)} className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 px-3 py-1.5 rounded-lg font-medium transition text-xs print:hidden">
                                                                    <Bell className="w-3.5 h-3.5" /> Remind
                                                                </button>
                                                                <button 
                                                                    onClick={() => { setSelectedPaymentForMark(row); setShowMarkPaidModal(true); }}
                                                                    className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-lg font-medium transition text-xs print:hidden"
                                                                >
                                                                    <DollarSign className="w-3.5 h-3.5" /> Mark Paid
                                                                </button>
                                                                <button 
                                                                    onClick={() => {
                                                                        const date = prompt('Enter new due date (YYYY-MM-DD):');
                                                                        if (date) {
                                                                            updatePaymentDueDateAction(row.id, date)
                                                                                .then(() => { toast.success('Extension granted!'); fetchData(); })
                                                                                .catch(e => toast.error(e.message));
                                                                        }
                                                                    }}
                                                                    className="p-1.5 text-muted-ink hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition print:hidden"
                                                                    title="Grant Extension"
                                                                >
                                                                    <Calendar className="w-4 h-4" />
                                                                </button>
                                                            </>
                                                        )}
                                                        <button 
                                                            onClick={async () => {
                                                                const student = enrollments.find((e: any) => e.id === row.enrollmentId)?.student;
                                                                setActiveStudentForPDF(student ? { ...student, enrollmentId: row.enrollmentId } : null);
                                                                setTimeout(() => {
                                                                    handleDownloadPDF('statement-pdf-template', `Statement_${student?.firstName || 'Student'}.pdf`);
                                                                    setTimeout(() => setActiveStudentForPDF(null), 1000);
                                                                }, 200);
                                                            }}
                                                            className="p-1.5 text-brand hover:bg-indigo-50 rounded-lg transition"
                                                            title="Download Statement PDF"
                                                        >
                                                            <Receipt className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                        {loading && paymentLedger.length === 0 && (
                                            <tr><td colSpan={5} className="px-6 py-12 text-center text-muted-ink"><Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-200 motion-reduce:animate-none" /></td></tr>
                                        )}
                                        {!loading && paymentLedger.length === 0 && (
                                            <tr><td colSpan={5} className="px-6 py-12 text-center text-muted-ink">No payment records yet.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* DISCOUNTS TAB */}
                    {activeTab === 'discounts' && (
                        <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="font-display text-xl font-semibold text-foreground">Discount Coupons</h2>
                                <button type="button" onClick={() => setShowCouponForm(true)} className="app-secondary">
                                    <Plus className="w-4 h-4" /> Create Coupon
                                </button>
                            </div>

                            {showCouponForm && (
                                <div className="mb-6 border border-purple-200 bg-purple-50/30 rounded-2xl p-6">
                                    <div className="flex justify-between items-center mb-4">
                                        <h3 className="font-bold text-foreground">New Discount Coupon</h3>
                                        <button onClick={() => setShowCouponForm(false)}><X className="w-5 h-5 text-muted-ink hover:text-gray-600" /></button>
                                    </div>
                                    <form onSubmit={handleCreateCoupon} className="space-y-4">
                                        <div className="grid grid-cols-3 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-foreground mb-1">Coupon Code</label>
                                                <input value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} required placeholder="SAVE20" className="w-full border border-border-subtle rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-foreground mb-1">Discount (%)</label>
                                                <input type="number" value={couponPct} onChange={e => { setCouponPct(e.target.value); setCouponAmt(''); }} placeholder="20" className="w-full border border-border-subtle rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-foreground mb-1">Flat Amount (₹)</label>
                                                <input type="number" value={couponAmt} onChange={e => { setCouponAmt(e.target.value); setCouponPct(''); }} placeholder="500" className="w-full border border-border-subtle rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
                                            </div>
                                        </div>
                                        <button type="submit" className="app-primary">
                                            Save Coupon
                                        </button>
                                    </form>
                                </div>
                            )}

                            {coupons.length === 0 && !showCouponForm ? (
                                <div className="text-center py-16 border-2 border-dashed border-border-subtle rounded-2xl">
                                    <Tag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                    <p className="text-muted-ink font-medium">No active discount coupons</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {coupons.map((c: any) => (
                                        <div key={c.id} className="border border-border-subtle rounded-2xl p-6 bg-purple-50/10 hover:border-purple-300 transition">
                                            <div className="flex justify-between items-start mb-2">
                                                <span className="font-mono font-bold text-lg text-purple-700">{c.code}</span>
                                                <span className="text-xs font-bold text-purple-600 bg-purple-100 px-2 py-0.5 rounded-full">ACTIVE</span>
                                            </div>
                                            <p className="text-2xl font-black text-foreground">
                                                {c.discountPct ? `${c.discountPct}% OFF` : `₹${c.discountAmt} OFF`}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ASSIGNMENTS TAB */}
                    {activeTab === 'assignments' && (
                        <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="font-display text-xl font-semibold text-foreground">
                                    Tests &amp; Homework
                                </h2>
                                <button 
                                    onClick={() => setShowAssignmentForm(!showAssignmentForm)} 
                                    className="app-secondary"
                                >
                                    <Plus className="w-4 h-4" /> {showAssignmentForm ? 'Cancel' : 'Assign Work'}
                                </button>
                            </div>
                            <Link href="/teacher/homework" className="app-secondary mb-6">
                                <CheckCircle2 className="h-4 w-4" /> Review submitted homework
                            </Link>

                            {showAssignmentForm && (
                                <div className="mb-8 border border-indigo-100 bg-indigo-50/30 rounded-2xl p-6 shadow-sm">
                                    <form onSubmit={handleAssignTest} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                                        <div>
                                            <label className="block text-xs font-black text-muted-ink mb-1.5 ml-1">Work Type</label>
                                            <select name="kind" defaultValue="HOMEWORK" className="w-full bg-surface border border-border-subtle rounded-xl px-3 py-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition">
                                                <option value="HOMEWORK">Homework</option>
                                                <option value="TEST">Test</option>
                                            </select>
                                        </div>
                                        <div className="md:col-span-1">
                                            <label className="block text-xs font-black text-muted-ink mb-1.5 ml-1">Select Test</label>
                                            <select name="testId" required className="w-full bg-surface border border-border-subtle rounded-xl px-3 py-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition">
                                                <option value="">-- Choose Test --</option>
                                                {availableTests.map((t: any) => (
                                                    <option key={t.id} value={t.id}>{t.title}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-black text-muted-ink mb-1.5 ml-1">Scheduled For</label>
                                            <input type="datetime-local" name="scheduledFor" className="w-full bg-surface border border-border-subtle rounded-xl px-3 py-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-black text-muted-ink mb-1.5 ml-1">Deadline</label>
                                            <input type="datetime-local" name="deadline" className="w-full bg-surface border border-border-subtle rounded-xl px-3 py-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition" />
                                        </div>
                                        <div className="flex gap-2">
                                            <div className="flex-1">
                                                <label className="block text-xs font-black text-muted-ink mb-1.5 ml-1">Max Attempts</label>
                                                <input type="number" min="1" name="maxAttempts" defaultValue="1" className="w-full bg-surface border border-border-subtle rounded-xl px-3 py-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition" />
                                            </div>
                                            <button type="submit" className="app-primary">
                                                Assign
                                            </button>
                                        </div>
                                        <div className="md:col-span-6">
                                            <label className="block text-xs font-black text-muted-ink mb-1.5 ml-1">Instructions (optional)</label>
                                            <textarea name="instructions" maxLength={2000} rows={2} placeholder="What should students complete or submit?" className="w-full bg-surface border border-border-subtle rounded-xl px-3 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none transition" />
                                        </div>
                                    </form>
                                </div>
                            )}

                            {batch.assignments.length === 0 ? (
                                <div className="text-center py-20 bg-surface border-2 border-dashed border-border-subtle rounded-3xl">
                                    <ClipboardList className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                                    <p className="text-muted-ink font-bold">No tests assigned to this batch yet.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {batch.assignments.map((assignment: any) => (
                                        <div key={assignment.id} className="bg-surface border border-border-subtle rounded-3xl p-6 shadow-sm hover:shadow-md transition group overflow-hidden relative">
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="p-3 bg-indigo-50 text-brand rounded-2xl transition-transform">
                                                    <ClipboardList className="w-6 h-6" />
                                                </div>
                                                <span className={`text-xs font-black px-2 py-1 rounded-full border ${assignment.kind === 'HOMEWORK' ? 'bg-violet-50 text-violet-700 border-violet-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                                                    {assignment.kind === 'HOMEWORK' ? 'Homework' : 'Test'}
                                                </span>
                                            </div>
                                            <h3 className="text-lg font-black text-foreground mb-2">{assignment.test?.title}</h3>
                                            {assignment.instructions && <p className="text-sm text-muted-ink mb-3">{assignment.instructions}</p>}
                                            <div className="space-y-2 text-xs font-bold text-muted-ink">
                                                <div className="flex justify-between border-b border-gray-50 pb-1">
                                                    <span>Scheduled:</span>
                                                    <span className="text-foreground">{assignment.scheduledFor ? new Date(assignment.scheduledFor).toLocaleString() : 'Immediate'}</span>
                                                </div>
                                                <div className="flex justify-between border-b border-gray-50 pb-1">
                                                    <span>Deadline:</span>
                                                    <span className="text-foreground">{assignment.deadline ? new Date(assignment.deadline).toLocaleString() : 'No Limit'}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Max Attempts:</span>
                                                    <span className="text-brand bg-indigo-50 px-2 rounded-full">{assignment.maxAttempts}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ANALYTICS TAB */}
                    {activeTab === 'analytics' && (
                        <div className="animate-in fade-in duration-300 motion-reduce:animate-none">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                                <div>
                                    <h2 className="font-display text-xl font-semibold text-foreground">
                                        Batch Performance Analytics
                                    </h2>
                                    <p className="mt-1 text-sm text-muted-ink">Track student results and filter for Entrance Exams.</p>
                                </div>
                                <div className="flex items-center gap-2 bg-surface-muted p-1 rounded-xl w-full md:w-auto">
                                    <select 
                                        value={selectedAnalyticsTest}
                                        onChange={(e) => setSelectedAnalyticsTest(e.target.value)}
                                        className="bg-surface text-foreground text-xs font-bold px-3 py-2 rounded-lg border-none focus:ring-2 focus:ring-indigo-500 outline-none min-w-[200px]"
                                    >
                                        <option value="all">Check All Test Results</option>
                                        {assignments.map((a: any) => (
                                            <option key={a.testId} value={a.testId}>
                                                {a.test?.title}{a.test?.mode === 'STRICT' ? ' (strict)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Aggregated Stats Overview */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                                <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100">
                                    <p className="text-xs font-black text-indigo-400 mb-1">Total Attempts</p>
                                    <p className="text-3xl font-black text-brand">{attempts.length}</p>
                                </div>
                                <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
                                    <p className="text-xs font-black text-emerald-400 mb-1">Avg Score %</p>
                                    <p className="text-3xl font-black text-emerald-700">
                                        {attempts.length > 0
                                            ? Math.round(attempts.reduce((acc, curr) => acc + (curr.totalScore / (curr.test?.totalMarks || 100)) * 100, 0) / attempts.length)
                                            : 0}%
                                    </p>
                                </div>
                                <div className="bg-amber-50 p-6 rounded-3xl border border-amber-100">
                                    <p className="text-xs font-black text-amber-400 mb-1">Assigned Tests</p>
                                    <p className="text-3xl font-black text-amber-700">{assignments.length}</p>
                                </div>
                                <div className="bg-purple-50 p-6 rounded-3xl border border-purple-100">
                                    <p className="text-xs font-black text-purple-400 mb-1">Top Score</p>
                                    <p className="text-3xl font-black text-purple-700">
                                        {attempts.length > 0 ? Math.max(...attempts.map(a => a.totalScore)) : 0}
                                    </p>
                                </div>
                            </div>

                            <div className="border border-border-subtle rounded-3xl overflow-hidden shadow-sm">
                                <table className="min-w-full divide-y divide-border-subtle">
                                    <thead className="bg-surface-muted">
                                        <tr>
                                            <th className="px-6 py-4 text-left text-xs font-black text-muted-ink">Student</th>
                                            <th className="px-6 py-4 text-left text-xs font-black text-muted-ink">Test Title</th>
                                            <th className="px-6 py-4 text-left text-xs font-black text-muted-ink">Mode</th>
                                            <th className="px-6 py-4 text-left text-xs font-black text-muted-ink">Score</th>
                                            <th className="px-6 py-4 text-left text-xs font-black text-muted-ink">Accuracy</th>
                                            <th className="px-6 py-4 text-right text-xs font-black text-muted-ink">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-surface divide-y divide-gray-50">
                                        {attempts
                                            .filter(a => selectedAnalyticsTest === 'all' || a.testId === selectedAnalyticsTest)
                                            .map((attempt: any) => {
                                                const totalQuestions = attempt.totalCorrect + attempt.totalIncorrect + attempt.totalSkipped;
                                                const accuracy = totalQuestions > 0 ? Math.round((attempt.totalCorrect / (attempt.totalCorrect + attempt.totalIncorrect)) * 100) : 0;
                                                return (
                                                    <tr key={attempt.id} className="hover:bg-gray-50/50 transition duration-200">
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="text-sm font-bold text-foreground flex items-center gap-2">
                                                                {attempt.user?.firstName} {attempt.user?.lastName}
                                                                {batch.enrollments.find((e: any) => e.studentId === attempt.userId)?.status === 'SUSPENDED' && (
                                                                    <span className="text-xs bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-black tracking-tighter border border-rose-200">Suspended</span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="text-sm font-medium text-foreground">{attempt.test?.title}</div>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${attempt.test?.mode === 'STRICT' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                                {attempt.test?.mode}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="text-sm font-black text-brand">{attempt.totalScore} <span className="text-muted-ink font-medium">/ {attempt.test?.totalMarks}</span></div>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-16 bg-surface-muted h-1.5 rounded-full overflow-hidden">
                                                                    <div className={`h-full rounded-full ${accuracy > 80 ? 'bg-emerald-500' : accuracy > 50 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${accuracy}%` }}></div>
                                                                </div>
                                                                <span className="text-xs font-bold text-foreground">{accuracy}%</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-medium text-muted-ink">
                                                            {attempt.endTime ? new Date(attempt.endTime).toLocaleDateString('en-IN') : 'N/A'}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        {attempts.length === 0 && (
                                            <tr>
                                                <td colSpan={6} className="px-6 py-12 text-center text-muted-ink italic font-medium">No results recorded for this batch yet.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* MARK PAID MODAL */}
            {showMarkPaidModal && selectedPaymentForMark && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-surface rounded-3xl shadow-2xl max-w-md w-full p-8 animate-in zoom-in duration-200 motion-reduce:animate-none">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-display font-bold text-foreground">Mark Payment as Paid</h3>
                            <button type="button" onClick={() => setShowMarkPaidModal(false)} className={ICON_BTN} aria-label="Close"><X className="h-5 w-5" aria-hidden /></button>
                        </div>
                        
                        <div className="bg-emerald-50 p-4 rounded-2xl mb-6">
                            <p className="text-xs font-bold text-emerald-600 mb-1">Payment Detail</p>
                            <p className="text-lg font-black text-emerald-900">₹ {selectedPaymentForMark.amount?.toLocaleString('en-IN')}</p>
                            <p className="text-sm text-emerald-700">{selectedPaymentForMark.description}</p>
                            {selectedPaymentForMark.status === 'PENDING_VERIFICATION' && selectedPaymentForMark.transactionId && (
                                <p className="text-sm text-emerald-800 mt-2">
                                    The student reports paying by UPI, reference <span className="font-mono font-bold">{selectedPaymentForMark.transactionId}</span>. Find it in your bank app before confirming.
                                </p>
                            )}
                        </div>

                        <form action={async (formData) => {
                            try {
                                await markPaymentPaidAction(formData);
                                toast.success('Payment recorded! Generating receipt...');
                                setShowMarkPaidModal(false);
                                // Trigger PDF logic
                                setActivePaymentForPDF(selectedPaymentForMark);
                                setTimeout(() => {
                                    handleDownloadPDF('receipt-pdf-template', `Receipt_${selectedPaymentForMark.id.slice(-6)}.pdf`);
                                    setTimeout(() => setActivePaymentForPDF(null), 1000);
                                    fetchData();
                                }, 500);
                            } catch (err: any) {
                                toast.error(err.message || 'Failed to record payment');
                            }
                        }} className="space-y-4">
                            <input type="hidden" name="paymentId" value={selectedPaymentForMark.id} />
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Amount Received (₹)</label>
                                <input type="number" name="amountReceived" defaultValue={selectedPaymentForMark.amount} required className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-lg" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Payment Mode</label>
                                <select name="paymentMode" required className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 outline-none">
                                    <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                                    <option value="Cash">Cash</option>
                                    <option value="Bank Transfer">Bank Transfer (NEFT/IMPS)</option>
                                    <option value="Cheque">Cheque</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Payment Date</label>
                                <input type="date" name="paidAt" defaultValue={new Date().toISOString().split('T')[0]} className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 outline-none" />
                            </div>
                            <button type="submit" className="app-primary mt-4 w-full">
                                Confirm & Mark Paid
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* NEW CLASS CHALLENGE MODAL */}
            {showChallengeForm && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-surface rounded-3xl shadow-2xl max-w-md w-full p-8 animate-in zoom-in duration-200 motion-reduce:animate-none">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-display font-bold text-foreground">New Class Challenge</h3>
                            <button type="button" onClick={() => setShowChallengeForm(false)} className={ICON_BTN} aria-label="Close"><X className="h-5 w-5" aria-hidden /></button>
                        </div>
                        <form onSubmit={handleCreateChallenge} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Title</label>
                                <input
                                    type="text" required value={challengeForm.title}
                                    onChange={(e) => setChallengeForm((f) => ({ ...f, title: e.target.value }))}
                                    placeholder="e.g. Weekend Practice Sprint"
                                    className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground mb-1">Ranked by</label>
                                <select
                                    value={challengeForm.metric}
                                    onChange={(e) => setChallengeForm((f) => ({ ...f, metric: e.target.value }))}
                                    className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                                >
                                    {Object.entries(CHALLENGE_METRIC_LABEL).map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Starts</label>
                                    <input
                                        type="date" required value={challengeForm.startDate}
                                        onChange={(e) => setChallengeForm((f) => ({ ...f, startDate: e.target.value }))}
                                        className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Ends</label>
                                    <input
                                        type="date" required value={challengeForm.endDate}
                                        onChange={(e) => setChallengeForm((f) => ({ ...f, endDate: e.target.value }))}
                                        className="w-full border border-border-subtle rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    />
                                </div>
                            </div>
                            <button
                                type="submit" disabled={creatingChallenge}
                                className="app-primary mt-4 w-full"
                            >
                                {creatingChallenge ? 'Creating…' : 'Start Challenge'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* STUDENT PROFILE MODAL (FINANCIAL DRILL-DOWN) */}
            {showStudentProfileModal && selectedStudentForProfile && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-surface rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col p-8 animate-in slide-in-from-bottom duration-300 motion-reduce:animate-none">
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h3 className="text-2xl font-black text-foreground">{selectedStudentForProfile.firstName} {selectedStudentForProfile.lastName}</h3>
                                <div className="flex bg-surface-muted p-1 rounded-xl mt-2 w-fit">
                                    <button 
                                        onClick={() => setActiveProfileTab('financial')}
                                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${activeProfileTab === 'financial' ? 'bg-surface text-foreground shadow-sm' : 'text-muted-ink hover:text-gray-700'}`}
                                    >
                                        Financials
                                    </button>
                                    <button 
                                        onClick={() => setActiveProfileTab('performance')}
                                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 ${activeProfileTab === 'performance' ? 'bg-surface text-brand shadow-sm' : 'text-muted-ink hover:text-gray-700'}`}
                                    >
                                        <BarChart3 className="w-3 h-3" /> Performance
                                    </button>
                                </div>
                            </div>
                            <button onClick={() => setShowStudentProfileModal(null)}><X className="w-6 h-6 text-muted-ink" /></button>
                        </div>

                        <div className="overflow-y-auto pr-2 space-y-6 flex-1">
                            {activeProfileTab === 'financial' ? (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-indigo-50 p-4 rounded-2xl">
                                            <p className="text-xs font-bold text-indigo-400">Total Paid</p>
                                            <p className="text-xl font-black text-brand">₹ {paymentLedger.filter(p => p.enrollmentId === showStudentProfileModal && p.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0).toLocaleString('en-IN')}</p>
                                        </div>
                                        <div className="bg-red-50 p-4 rounded-2xl">
                                            <p className="text-xs font-bold text-red-400">Total Outstanding</p>
                                            <p className="text-xl font-black text-red-700">₹ {paymentLedger.filter(p => p.enrollmentId === showStudentProfileModal && p.status !== 'PAID').reduce((acc, curr) => acc + curr.amount, 0).toLocaleString('en-IN')}</p>
                                        </div>
                                    </div>

                                    <div className="border border-border-subtle rounded-2xl overflow-hidden">
                                        <table className="min-w-full divide-y divide-border-subtle">
                                            <thead className="bg-surface-muted">
                                                <tr>
                                                    <th className="px-4 py-3 text-left text-xs font-bold text-muted-ink">Installment</th>
                                                    <th className="px-4 py-3 text-left text-xs font-bold text-muted-ink">Process</th>
                                                    <th className="px-4 py-3 text-left text-xs font-bold text-muted-ink">Status</th>
                                                    <th className="px-4 py-3 text-right text-xs font-bold text-muted-ink">Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-surface divide-y divide-border-subtle">
                                                {paymentLedger.filter(p => p.enrollmentId === showStudentProfileModal).map((p: any) => (
                                                    <tr key={p.id} className="hover:bg-surface-muted transition">
                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <div className="text-sm font-bold text-foreground">{p.description}</div>
                                                            {p.status === 'PAID' && <div className="text-xs font-black text-indigo-500">REC-{p.id.slice(-6).toUpperCase()}</div>}
                                                        </td>
                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <div className="text-xs font-black text-foreground">{p.status === 'PAID' ? 'PAID ON' : 'DUE BY'}</div>
                                                            <div className="text-xs text-muted-ink font-medium">{(p.status === 'PAID' ? p.paidAt : p.dueDate) ? new Date(p.status === 'PAID' ? p.paidAt : p.dueDate).toLocaleDateString('en-IN') : '—'}</div>
                                                        </td>
                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <span className={`px-2 py-0.5 rounded-full text-xs font-black ${p.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                                                {p.status}
                                                            </span>
                                                            {p.status === 'PAID' && <div className="text-[8px] text-muted-ink font-bold mt-1">{p.paymentMode}</div>}
                                                        </td>
                                                        <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-black text-foreground">₹ {p.amount?.toLocaleString('en-IN')}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (() => {
                                const studentAttempts = attempts.filter((a: any) => a.userId === selectedStudentForProfile.id);
                                const studentAvg = studentAttempts.length > 0 
                                    ? (studentAttempts.reduce((acc, curr) => acc + curr.totalScore, 0) / studentAttempts.length)
                                    : 0;
                                const batchAvg = attempts.length > 0
                                    ? (attempts.reduce((acc, curr) => acc + curr.totalScore, 0) / attempts.length)
                                    : 0;
                                const topperScore = attempts.length > 0
                                    ? Math.max(...attempts.map(a => a.totalScore))
                                    : 0;

                                return (
                                    <div className="space-y-6">
                                        <div className="grid grid-cols-3 gap-4">
                                            <div className="bg-indigo-50 p-4 rounded-2xl text-center">
                                                <p className="text-xs font-bold text-indigo-400">Avg Score</p>
                                                <p className="text-xl font-black text-brand">{studentAvg.toFixed(1)}</p>
                                            </div>
                                            <div className="bg-surface-muted p-4 rounded-2xl text-center">
                                                <p className="text-xs font-bold text-muted-ink">Batch Avg</p>
                                                <p className="text-xl font-black text-foreground">{batchAvg.toFixed(1)}</p>
                                            </div>
                                            <div className="bg-emerald-50 p-4 rounded-2xl text-center">
                                                <p className="text-xs font-bold text-emerald-400">Batch Top</p>
                                                <p className="text-xl font-black text-emerald-700">{topperScore}</p>
                                            </div>
                                        </div>

                                        <div className="h-48 w-full bg-surface-muted rounded-2xl p-4 border border-border-subtle">
                                            <p className="text-xs font-black text-muted-ink mb-4">Benchmarking Comparison</p>
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart data={[
                                                    { name: 'Student', score: studentAvg },
                                                    { name: 'Batch Avg', score: batchAvg },
                                                    { name: 'Batch Top', score: topperScore }
                                                ]}>
                                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 'bold' }} />
                                                    <YAxis hide />
                                                    <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                                                    <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={30}>
                                                        {[0,1,2].map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={index === 0 ? '#6366f1' : index === 1 ? '#94a3b8' : '#10b981'} />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>

                                        <div>
                                            <h4 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                                                <Clock className="w-4 h-4 text-indigo-500" /> Recent Attempts (Top 5)
                                            </h4>
                                            <div className="space-y-3">
                                                {studentAttempts.slice(0, 5).map((a: any) => (
                                                    <div key={a.id} className="bg-surface border border-border-subtle p-3 rounded-xl flex items-center justify-between hover:shadow-sm transition">
                                                        <div>
                                                            <p className="text-xs font-bold text-foreground">{a.test?.title}</p>
                                                            <p className="text-xs text-muted-ink font-medium">{new Date(a.endTime).toLocaleDateString('en-IN')}</p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-sm font-black text-brand">{a.totalScore} <span className="text-gray-300">/ {a.test?.totalMarks}</span></p>
                                                        </div>
                                                    </div>
                                                ))}
                                                {studentAttempts.length === 0 && <p className="text-xs text-muted-ink italic text-center py-4">No attempts recorded yet.</p>}
                                            </div>
                                        </div>
                                    </div>
                                )})()}
                        </div>

                        <div className="pt-6 border-t mt-6 flex gap-3">
                            <button 
                                onClick={() => {
                                    const enrollment = enrollments.find((e: any) => e.id === showStudentProfileModal);
                                    setActiveStudentForPDF(enrollment?.student ? { ...enrollment.student, enrollmentId: enrollment.id } : null);
                                    setTimeout(() => {
                                        handleDownloadPDF('statement-pdf-template', `Statement_${enrollment?.student?.firstName || 'Student'}.pdf`);
                                        setTimeout(() => setActiveStudentForPDF(null), 1000);
                                    }, 200);
                                }}
                                className="app-primary flex-1"
                            >
                                <Receipt className="w-5 h-5" /> Download Statement PDF
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CUSTOM ASSIGNMENT MODAL (OVERRIDE) */}
            {showCustomAssignModal && selectedEnrollmentForFee && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-surface rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col p-8 animate-in zoom-in duration-200 motion-reduce:animate-none">
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h3 className="text-xl font-display font-bold text-foreground">Custom Fee Override</h3>
                                <p className="text-sm text-muted-ink">Student: {selectedEnrollmentForFee.student?.firstName} {selectedEnrollmentForFee.student?.lastName}</p>
                            </div>
                            <button type="button" onClick={() => setShowCustomAssignModal(false)} className={ICON_BTN} aria-label="Close"><X className="h-5 w-5" aria-hidden /></button>
                        </div>

                        <div className="overflow-y-auto pr-2 flex-1 space-y-6">
                            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden />
                                <p className="text-sm text-amber-900 dark:text-amber-200">Assigning a custom fee will wipe out all existing upcoming/unpaid invoices for this student and replace them with these new installments.</p>
                            </div>

                            <div className="space-y-4">
                                {customInstallments.map((inst: any, idx: number) => (
                                    <div key={idx} className="flex gap-3 items-center bg-surface-muted p-3 rounded-xl border border-border-subtle">
                                        <div className="flex-1">
                                            <label className="block text-xs font-bold text-muted-ink mb-1">Description</label>
                                            <input value={inst.description} onChange={e => {
                                                const newInst = [...customInstallments];
                                                newInst[idx].description = e.target.value;
                                                setCustomInstallments(newInst);
                                            }} className="w-full border-none bg-transparent p-0 text-sm font-bold focus:ring-0" />
                                        </div>
                                        <div className="w-24">
                                            <label className="block text-xs font-bold text-muted-ink mb-1">Amount (₹)</label>
                                            <input type="number" value={inst.amount} onChange={e => {
                                                const newInst = [...customInstallments];
                                                newInst[idx].amount = e.target.value;
                                                setCustomInstallments(newInst);
                                            }} className="w-full border-none bg-transparent p-0 text-sm font-black text-brand focus:ring-0" />
                                        </div>
                                        <div className="w-24">
                                            <label className="block text-xs font-bold text-muted-ink mb-1">Offset (Days)</label>
                                            <input type="number" value={inst.relativeDaysFromJoin} onChange={e => {
                                                const newInst = [...customInstallments];
                                                newInst[idx].relativeDaysFromJoin = parseInt(e.target.value) || 0;
                                                setCustomInstallments(newInst);
                                            }} className="w-full border-none bg-transparent p-0 text-sm focus:ring-0" />
                                        </div>
                                        <button onClick={() => setCustomInstallments(customInstallments.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-600 mt-4"><X className="w-4 h-4" /></button>
                                    </div>
                                ))}
                                <button onClick={() => setCustomInstallments([...customInstallments, { description: `New Installment ${customInstallments.length+1}`, amount: '0', relativeDaysFromJoin: 30 }])} className="w-full border-2 border-dashed border-border-subtle rounded-xl py-3 text-xs font-bold text-muted-ink hover:border-indigo-200 hover:text-indigo-500 transition">+ Add Manual Override</button>
                            </div>
                        </div>

                        <div className="pt-6 border-t mt-6">
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <p className="text-xs font-bold text-muted-ink">Total Customized Amount</p>
                                    <p className="text-xl font-black text-foreground">₹ {customInstallments.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0).toLocaleString('en-IN')}</p>
                                </div>
                                <button 
                                    onClick={async () => {
                                        try {
                                            const total = customInstallments.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
                                            if (total <= 0) return toast.error('Total amount must be greater than 0');
                                            
                                            // Call Server Action
                                            await assignCustomFeeToStudentAction({
                                                enrollmentId: selectedEnrollmentForFee.id,
                                                installments: customInstallments
                                            });
                                            
                                            toast.success('Custom plan assigned successfully!');
                                            setShowCustomAssignModal(false);
                                            fetchData();
                                        } catch (err: any) {
                                            toast.error(err.message || 'Failed to assign custom plan');
                                        }
                                    }}
                                    className="app-primary"
                                >
                                    Confirm Override
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* FEE STRUCTURE DRAWER */}
            {showFeeForm && (
                <div className="fixed inset-0 z-50 flex justify-end no-print">
                    <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm transition-opacity" onClick={() => { setShowFeeForm(false); setEditingFee(null); }}></div>
                    <div className="relative w-full max-w-xl bg-surface h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 motion-reduce:animate-none">
                        <div className="flex justify-between items-center p-6 border-b border-border-subtle">
                            <div>
                                <h2 className="text-xl font-display font-bold text-foreground">{editingFee ? 'Edit Fee Structure' : 'Create Fee Structure'}</h2>
                                <p className="text-xs text-muted-ink font-medium">Define smart installments for your students.</p>
                            </div>
                            <button onClick={() => { setShowFeeForm(false); setEditingFee(null); }} className="text-muted-ink hover:text-gray-900 transition"><X className="w-6 h-6" /></button>
                        </div>
                        <form onSubmit={handleCreateFeeStructure} className="flex flex-col flex-1 overflow-hidden">
                            <div className="p-6 flex-1 overflow-y-auto space-y-6">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-bold text-foreground mb-2">Structure Name</label>
                                        <input required value={feeFormData.name} onChange={e => setFeeFormData({...feeFormData, name: e.target.value})} placeholder="e.g. Standard 12th PCM" className="w-full border border-border-subtle rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-foreground mb-2">Total amount (₹)</label>
                                        <input type="number" required value={feeFormData.totalAmount} onChange={e => setFeeFormData({...feeFormData, totalAmount: e.target.value})} placeholder="60000" className="w-full border border-border-subtle rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 outline-none font-black text-xl text-emerald-600" />
                                    </div>
                                </div>

                                <div className="bg-surface-muted p-6 rounded-2xl border border-border-subtle space-y-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <RefreshCw className="w-4 h-4 text-indigo-500" />
                                        <h3 className="text-sm font-bold text-foreground">Smart Fee Generator</h3>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-muted-ink mb-1">Installments</label>
                                            <input type="number" value={feeNumInstallments} onChange={e => setFeeNumInstallments(e.target.value)} className="w-full border border-border-subtle rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-muted-ink mb-1">Interval (Days)</label>
                                            <input type="number" value={feeIntervalDays} onChange={e => setFeeIntervalDays(e.target.value)} className="w-full border border-border-subtle rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => { setFeeNumInstallments('1'); setFeeIntervalDays('0'); }} className="flex-1 bg-surface border border-border-subtle py-1.5 rounded-lg text-xs font-black hover:bg-surface-muted transition tracking-tighter">One-time</button>
                                        <button type="button" onClick={() => { setFeeNumInstallments('3'); setFeeIntervalDays('90'); }} className="flex-1 bg-surface border border-border-subtle py-1.5 rounded-lg text-xs font-black hover:bg-surface-muted transition tracking-tighter">Quarterly</button>
                                        <button type="button" onClick={() => { setFeeNumInstallments('12'); setFeeIntervalDays('30'); }} className="flex-1 bg-surface border border-border-subtle py-1.5 rounded-lg text-xs font-black hover:bg-surface-muted transition tracking-tighter">Monthly</button>
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={autoGenerateInstallments}
                                        className="app-secondary w-full"
                                    >
                                        Auto-Generate Installment Plan
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <label className="text-xs font-bold text-muted-ink">Installment Breakdown</label>
                                        <button type="button" onClick={() => setFeeFormData({...feeFormData, installments: [...feeFormData.installments, {amount: '', description: `Installment ${feeFormData.installments.length + 1}`, relativeDaysFromJoin: (feeFormData.installments.length * 30)}]})} className="text-xs text-brand font-bold hover:underline">+ Add Manual Row</button>
                                    </div>
                                    {feeFormData.installments.map((inst, idx) => (
                                        <div key={idx} className="flex gap-3 items-center bg-surface p-3 rounded-xl border border-border-subtle shadow-sm animate-in fade-in slide-in-from-left duration-200 motion-reduce:animate-none" style={{ animationDelay: `${idx * 50}ms` }}>
                                            <input value={inst.description} onChange={e => {
                                                const newInst = [...feeFormData.installments];
                                                newInst[idx].description = e.target.value;
                                                setFeeFormData({...feeFormData, installments: newInst});
                                            }} placeholder="Description" className="flex-1 border-none focus:ring-0 text-sm font-medium text-foreground p-0 outline-none" />
                                            <div className="flex items-center gap-2 border-l pl-3">
                                                <span className="text-xs font-bold text-muted-ink">₹</span>
                                                <input value={inst.amount} onChange={e => {
                                                    const newInst = [...feeFormData.installments];
                                                    newInst[idx].amount = e.target.value;
                                                    setFeeFormData({...feeFormData, installments: newInst});
                                                }} type="number" required placeholder="0" className="w-20 border-none focus:ring-0 text-sm font-bold text-emerald-600 p-0 outline-none" />
                                            </div>
                                            <div className="flex items-center gap-2 border-l pl-3">
                                                <span className="text-xs font-bold text-muted-ink">D+</span>
                                                <input value={inst.relativeDaysFromJoin} onChange={e => {
                                                    const newInst = [...feeFormData.installments];
                                                    newInst[idx].relativeDaysFromJoin = parseInt(e.target.value) || 0;
                                                    setFeeFormData({...feeFormData, installments: newInst});
                                                }} type="number" required className="w-12 border-none focus:ring-0 text-sm font-bold text-muted-ink p-0 outline-none" />
                                            </div>
                                            {idx > 0 && <button type="button" onClick={() => {
                                                const newInst = feeFormData.installments.filter((_, i) => i !== idx);
                                                setFeeFormData({...feeFormData, installments: newInst});
                                            }} className="text-red-400 hover:text-red-600 p-1"><X className="w-4 h-4" /></button>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="p-6 border-t border-border-subtle bg-surface-muted flex gap-3 justify-end items-center">
                                <div className="flex-1">
                                    <p className="text-xs font-bold text-muted-ink">Calculated Sum</p>
                                    <p className={`text-sm font-black ${Math.abs(feeFormData.installments.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0) - parseFloat(feeFormData.totalAmount)) < 0.01 ? 'text-emerald-600' : 'text-red-500 underline'}`}>
                                        ₹ {feeFormData.installments.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0).toLocaleString('en-IN')} / {parseFloat(feeFormData.totalAmount || "0").toLocaleString('en-IN')}
                                    </p>
                                </div>
                                <button type="button" onClick={() => { setShowFeeForm(false); setEditingFee(null); }} className="app-secondary">Cancel</button>
                                <button type="submit" className="app-primary">
                                    {editingFee ? 'Update Plan' : 'Generate Plan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* THE OFF-SCREEN PDF TEMPLATE (NUCLEAR FIX FOR PRINT BUGS) */}
            <div style={{ position: 'absolute', left: '-9999px', top: 0, opacity: 0, pointerEvents: 'none', colorScheme: 'light' }}>
                <div id="receipt-pdf-template" className="w-[800px] bg-white p-12 text-black font-sans" style={{ color: 'var(--pdf-black)', backgroundColor: 'var(--pdf-white)' }}>
                    <div className="flex justify-between items-center border-b-4 pb-6 mb-8" style={{ borderBottomColor: 'var(--pdf-brand)' }}>
                        <img src="/logo.png" className="h-20 object-contain" alt="Logo" />
                        <div className="text-right">
                            <h1 className="text-3xl font-black" style={{ color: 'var(--pdf-brand-deep)' }}>Sindhu&apos;s Mathswiz Classes</h1>
                            <p className="text-sm font-bold mt-1" style={{ color: 'var(--pdf-muted)' }}>Premium Mathematics Coaching</p>
                        </div>
                    </div>

                    <h2 className="text-2xl font-black mb-8 text-center border-b pb-2" style={{ color: 'var(--pdf-ink)', borderBottomColor: 'var(--pdf-rule)' }}>OFFICIAL FEE RECEIPT</h2>

                    <div className="grid grid-cols-2 gap-12 mb-10">
                        <div className="space-y-2">
                            <p className="text-xs font-bold tracking-tighter" style={{ color: 'var(--pdf-faint)' }}>Receipt Details</p>
                            <p className="text-sm"><strong>Receipt No:</strong> <span className="font-bold" style={{ color: 'var(--pdf-brand)' }}>REC-{activePaymentForPDF?.id?.slice(-6).toUpperCase()}</span></p>
                            <p className="text-sm"><strong>Date Paid:</strong> {activePaymentForPDF?.paidAt ? new Date(activePaymentForPDF.paidAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}</p>
                            <p className="text-sm"><strong>Payment Mode:</strong> <span className="font-bold">{activePaymentForPDF?.paymentMode}</span></p>
                        </div>
                        <div className="space-y-2 text-right">
                            <p className="text-xs font-bold tracking-tighter" style={{ color: 'var(--pdf-faint)' }}>Student Details</p>
                            <p className="text-lg font-black" style={{ color: 'var(--pdf-ink)' }}>{activePaymentForPDF?.enrollment?.student?.firstName} {activePaymentForPDF?.enrollment?.student?.lastName}</p>
                            <p className="text-sm font-medium" style={{ color: 'var(--pdf-muted)' }}>{activePaymentForPDF?.enrollment?.batch?.name}</p>
                        </div>
                    </div>

                    <table className="w-full text-left border-collapse mb-12">
                        <thead>
                            <tr className="border-t-2 border-b-2" style={{ backgroundColor: 'var(--pdf-wash)', borderColor: 'var(--pdf-rule)' }}>
                                <th className="p-4 font-black text-xs">Description</th>
                                <th className="p-4 font-black text-xs text-right">Amount Received</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style={{ borderBottomColor: 'var(--pdf-wash)' }} className="border-b">
                                <td className="p-4 text-sm font-bold" style={{ color: 'var(--pdf-ink-2)' }}>{activePaymentForPDF?.description}</td>
                                <td className="p-4 text-xl font-black text-right" style={{ color: 'var(--pdf-brand-2)' }}>₹ {activePaymentForPDF?.amount?.toLocaleString('en-IN')}</td>
                            </tr>
                        </tbody>
                    </table>

                    <div className="flex justify-between items-end mt-20 pt-10 border-t border-dashed" style={{ borderTopColor: 'var(--pdf-rule)' }}>
                        <div className="text-xs font-medium" style={{ color: 'var(--pdf-faint)' }}>
                            <p>This is a computer-generated receipt.</p>
                            <p>© {new Date().getFullYear()} Sindhu&apos;s Mathswiz Classes. All rights reserved.</p>
                        </div>
                        <div className="text-right">
                            <div className="w-40 h-16 border-b-2 mb-2" style={{ borderBottomColor: 'var(--pdf-rule)' }}></div>
                            <p className="text-xs font-black" style={{ color: 'var(--pdf-ink)' }}>Authorized Signatory</p>
                        </div>
                    </div>
                </div>

                {/* CONSOLIDATED STATEMENT TEMPLATE */}
                <div id="statement-pdf-template" className="w-[800px] bg-white p-12 text-black font-sans" style={{ color: 'var(--pdf-black)', backgroundColor: 'var(--pdf-white)' }}>
                    <div className="flex justify-between items-center border-b-4 pb-6 mb-8" style={{ borderBottomColor: 'var(--pdf-brand)' }}>
                        <img src="/logo.png" className="h-20 object-contain" alt="Logo" />
                        <div className="text-right">
                            <h1 className="text-3xl font-black" style={{ color: 'var(--pdf-brand-deep)' }}>Sindhu&apos;s Mathswiz Classes</h1>
                            <p className="text-sm font-bold mt-1" style={{ color: 'var(--pdf-muted)' }}>Financial Statement</p>
                        </div>
                    </div>

                    <div className="flex justify-between items-end mb-10">
                        <div>
                            <p className="text-xs font-bold tracking-tighter mb-1" style={{ color: 'var(--pdf-faint)' }}>Student</p>
                            <h2 className="text-2xl font-black" style={{ color: 'var(--pdf-ink)' }}>{activeStudentForPDF?.firstName} {activeStudentForPDF?.lastName}</h2>
                            <p className="text-sm font-medium" style={{ color: 'var(--pdf-muted)' }}>{batch.name}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold tracking-tighter mb-1" style={{ color: 'var(--pdf-faint)' }}>Generated On</p>
                            <p className="text-sm font-bold" style={{ color: 'var(--pdf-ink)' }}>{new Date().toLocaleDateString('en-IN')}</p>
                        </div>
                    </div>

                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-t-2 border-b-2" style={{ backgroundColor: 'var(--pdf-wash)', borderColor: 'var(--pdf-rule)' }}>
                                <th className="p-4 font-black text-xs">Description</th>
                                <th className="p-4 font-black text-xs">Due Date</th>
                                <th className="p-4 font-black text-xs">Status</th>
                                <th className="p-4 font-black text-xs text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderTopColor: 'var(--pdf-wash)' }}>
                            {paymentLedger.filter(p => p.enrollmentId === activeStudentForPDF?.enrollmentId).map((p: any) => (
                                <tr key={p.id}>
                                    <td className="p-4 text-xs font-bold" style={{ color: 'var(--pdf-ink-2)' }}>
                                        {p.description}
                                        {p.status === 'PAID' && <div className="text-[8px] mt-0.5" style={{ color: 'var(--pdf-brand-3)' }}>REC-{p.id.slice(-6).toUpperCase()} via {p.paymentMode}</div>}
                                    </td>
                                    <td className="p-4 text-xs font-medium" style={{ color: 'var(--pdf-muted)' }}>
                                        {p.status === 'PAID' ? `Paid: ${new Date(p.paidAt).toLocaleDateString('en-IN')}` : `Due: ${new Date(p.dueDate).toLocaleDateString('en-IN')}`}
                                    </td>
                                    <td className="p-4">
                                        <span className={`text-xs font-black px-2 py-0.5 rounded-full`} style={{ backgroundColor: p.status === 'PAID' ? 'var(--pdf-paid-wash-2)' : 'var(--pdf-due-wash-2)', color: p.status === 'PAID' ? 'var(--pdf-paid-2)' : 'var(--pdf-due-2)' }}>
                                            {p.status}
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm font-black text-right" style={{ color: 'var(--pdf-ink)' }}>₹ {p.amount?.toLocaleString('en-IN')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div className="mt-12 pt-6 border-t flex justify-between items-start" style={{ borderTopColor: 'var(--pdf-rule)' }}>
                        <div className="grid grid-cols-2 gap-8 w-full max-w-sm">
                            <div className="p-4 rounded-2xl border" style={{ backgroundColor: 'var(--pdf-paid-wash)', borderColor: 'var(--pdf-paid-wash-2)' }}>
                                <p className="text-xs font-bold mb-1" style={{ color: 'var(--pdf-paid)' }}>Total Paid</p>
                                <p className="text-xl font-black" style={{ color: 'var(--pdf-paid-deep)' }}>₹ {paymentLedger.filter(p => p.enrollmentId === activeStudentForPDF?.enrollmentId && p.status === 'PAID').reduce((acc, curr) => acc + curr.amount, 0).toLocaleString('en-IN')}</p>
                            </div>
                            <div className="p-4 rounded-2xl border" style={{ backgroundColor: 'var(--pdf-due-wash)', borderColor: 'var(--pdf-due-wash-2)' }}>
                                <p className="text-xs font-bold mb-1" style={{ color: 'var(--pdf-due)' }}>Balance</p>
                                <p className="text-xl font-black" style={{ color: 'var(--pdf-due-deep)' }}>₹ {paymentLedger.filter(p => p.enrollmentId === activeStudentForPDF?.enrollmentId && p.status !== 'PAID').reduce((acc, curr) => acc + curr.amount, 0).toLocaleString('en-IN')}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
