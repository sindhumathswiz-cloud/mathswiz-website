'use client';

import React, { useState } from 'react';
import { Eye, Plus, Trash2, X, Loader2, Ban, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

interface UserDirectoryTableProps {
    users: any[];
    searchQuery: string;
    onSearchChange: (value: string) => void;
    onUserAdded?: () => void;
    onUserDeleted?: () => void;
}

// Status and role tags: sentence case, tinted, readable in both modes.
const BADGE_STYLES: Record<string, string> = {
    'APPROVED': 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30',
    'PENDING': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30',
    'BLOCKED': 'bg-red-50 text-red-800 border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30',
    'STUDENT': 'bg-surface text-foreground border-border-subtle',
    'TEACHER': 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-200 dark:border-indigo-500/30',
    'ADMIN': 'bg-foreground text-background border-foreground',
    'REJECTED': 'bg-surface-muted text-muted-ink border-border-subtle',
};
const badge = 'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold';
const sentence = (value: string) => value ? value.charAt(0) + value.slice(1).toLowerCase() : value;

const StatusBadge = ({ status }: { status: string }) => (
    <span className={`${badge} ${BADGE_STYLES[status] || 'bg-surface-muted text-muted-ink border-border-subtle'}`}>
        {sentence(status)}
    </span>
);

const SubscriptionBadge = ({ premium }: { premium: boolean }) => (
    <span className={`${badge} ${premium ? 'bg-primary text-primary-ink border-[var(--primary-edge)]' : 'bg-surface text-muted-ink border-border-subtle'}`}>
        {premium ? 'Premium' : 'Free'}
    </span>
);

const iconAction = 'inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-border-subtle transition-[background-color] duration-[var(--dur-micro)] active:bg-border-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function AddUserModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        role: 'STUDENT',
        accountStatus: 'APPROVED',
        class: '',
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch('/api/admin/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (data.success) {
                toast.success('User created successfully!');
                onSuccess();
                onClose();
            } else {
                toast.error(data.error || 'Failed to create user');
            }
        } catch (err: any) {
            toast.error('Failed to create user: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="add-user-title">
            <div className="w-full max-w-lg rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
                    <h3 id="add-user-title" className="font-display text-lg font-semibold text-foreground">Add New User</h3>
                    <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-ink transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="new-user-first" className="mb-1 block text-sm font-bold text-foreground">First Name *</label>
                            <input id="new-user-first"
                                required
                                value={form.firstName}
                                onChange={e => setForm(prev => ({ ...prev, firstName: e.target.value }))}
                                className="app-field"
                            />
                        </div>
                        <div>
                            <label htmlFor="new-user-last" className="mb-1 block text-sm font-bold text-foreground">Last Name *</label>
                            <input id="new-user-last"
                                required
                                value={form.lastName}
                                onChange={e => setForm(prev => ({ ...prev, lastName: e.target.value }))}
                                className="app-field"
                            />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="new-user-email" className="mb-1 block text-sm font-bold text-foreground">Email *</label>
                        <input id="new-user-email"
                            type="email"
                            required
                            value={form.email}
                            onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
                            className="app-field"
                        />
                    </div>
                    <div>
                        <label htmlFor="new-user-phone" className="mb-1 block text-sm font-bold text-foreground">Phone</label>
                        <input id="new-user-phone"
                            value={form.phone}
                            onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                            className="app-field"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="new-user-role" className="mb-1 block text-sm font-bold text-foreground">Role *</label>
                            <select id="new-user-role"
                                value={form.role}
                                onChange={e => setForm(prev => ({ ...prev, role: e.target.value }))}
                                className="app-field"
                            >
                                <option value="STUDENT">Student</option>
                                <option value="TEACHER">Teacher</option>
                                <option value="PARENT">Parent</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="new-user-status" className="mb-1 block text-sm font-bold text-foreground">Status *</label>
                            <select id="new-user-status"
                                value={form.accountStatus}
                                onChange={e => setForm(prev => ({ ...prev, accountStatus: e.target.value }))}
                                className="app-field"
                            >
                                <option value="APPROVED">Approved</option>
                                <option value="PENDING">Pending</option>
                                <option value="BLOCKED">Blocked</option>
                            </select>
                        </div>
                    </div>
                    {form.role === 'STUDENT' && (
                        <div>
                            <label htmlFor="new-user-class" className="mb-1 block text-sm font-bold text-foreground">Class</label>
                            <input id="new-user-class"
                                value={form.class}
                                onChange={e => setForm(prev => ({ ...prev, class: e.target.value }))}
                                placeholder="e.g., Class 12"
                                className="app-field"
                            />
                        </div>
                    )}
                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="app-secondary flex-1"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="app-primary flex-1"
                        >
                            {loading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                            Create User
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export function UserDirectoryTable({ users, searchQuery, onSearchChange, onUserAdded, onUserDeleted }: UserDirectoryTableProps) {
    const router = useRouter();
    const [filterRole, setFilterRole] = React.useState('ALL');
    const [showAddModal, setShowAddModal] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [blockingId, setBlockingId] = useState<string | null>(null);
    // A delete that was refused because the account has records: why, and the offer to block it instead.
    const [refusal, setRefusal] = useState<{ userId: string; userName: string; message: string } | null>(null);

    const filteredUsers = users.filter((user: any) => {
        const matchesSearch = user.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                             user.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                             user.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                             user.mobileNumber?.includes(searchQuery);
        const matchesRole = filterRole === 'ALL' || user.role === filterRole;
        return matchesSearch && matchesRole;
    });

    const handleDelete = async (userId: string, userName: string) => {
        if (!confirm(`Delete ${userName} permanently? Only accounts with no records (no content, classes, tests or practice) can be deleted; for anyone else, block the account instead.`)) return;
        setDeletingId(userId);
        setRefusal(null);
        try {
            const res = await fetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
            const contentType = res.headers.get('content-type') || '';
            const data = contentType.includes('application/json') ? await res.json() : null;

            if (res.ok && data?.success) {
                toast.success('User deleted successfully');
                onUserDeleted?.();
                router.refresh();
            } else if (res.status === 409 && data?.canBlock) {
                setRefusal({ userId, userName, message: data.error });
            } else {
                toast.error(data?.error || `Failed to delete user (${res.status})`);
            }
        } catch (err: any) {
            toast.error('Delete failed: ' + err.message);
        } finally {
            setDeletingId(null);
        }
    };

    // Blocking stops the person signing in and keeps everything they made or did; unblocking restores access.
    const setBlocked = async (userId: string, userName: string, block: boolean) => {
        if (block && !confirm(`Block ${userName}? They will not be able to sign in. Everything they made or did is kept, and you can unblock them later.`)) return;
        setBlockingId(userId);
        try {
            const res = await fetch('/api/admin/users', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, action: block ? 'BLOCK' : 'UNBLOCK' }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
            toast.success(block ? `${userName} is blocked` : `${userName} can sign in again`);
            if (refusal?.userId === userId) setRefusal(null);
            router.refresh();
        } catch (err: any) {
            toast.error((block ? 'Could not block: ' : 'Could not unblock: ') + err.message);
        } finally {
            setBlockingId(null);
        }
    };

    const stats = {
        total: users.length,
        students: users.filter(u => u.role === 'STUDENT').length,
        teachers: users.filter(u => u.role === 'TEACHER').length,
        admins: users.filter(u => u.role === 'ADMIN').length
    };

    return (
        <div className="space-y-4">
            {/* Role filter: one row of counts that also filters the table */}
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by role">
                {[
                    { label: 'Total Users', count: stats.total, role: 'ALL' },
                    { label: 'Students', count: stats.students, role: 'STUDENT' },
                    { label: 'Teachers', count: stats.teachers, role: 'TEACHER' },
                    { label: 'Admins', count: stats.admins, role: 'ADMIN' },
                ].map((stat) => (
                    <button
                        type="button"
                        key={stat.role}
                        onClick={() => setFilterRole(stat.role)}
                        aria-pressed={filterRole === stat.role}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-[background-color,border-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${filterRole === stat.role ? 'border-foreground bg-foreground text-background' : 'border-border-subtle bg-surface text-foreground hover:bg-surface-muted active:bg-border-subtle'}`}
                    >
                        {stat.label}
                        <span className="tabular-nums opacity-75">{stat.count}</span>
                    </button>
                ))}
            </div>

            <div className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                <div className="flex flex-col items-start justify-between gap-4 border-b border-border-subtle px-5 py-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="font-display text-xl font-semibold text-foreground">Accounts</h2>
                            {filterRole !== 'ALL' && (
                                <button
                                    type="button"
                                    onClick={() => setFilterRole('ALL')}
                                    className="inline-flex min-h-8 items-center rounded-lg border border-border-subtle px-2.5 text-xs font-bold text-muted-ink transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                                >
                                    Clear Filter: {filterRole}
                                </button>
                            )}
                        </div>
                        <p className="text-sm text-muted-ink">Manage students, teachers, and account verified status.</p>
                    </div>
                    <button type="button" onClick={() => setShowAddModal(true)} className="app-primary">
                        <Plus className="h-4 w-4" aria-hidden="true" /> Add User
                    </button>
                </div>
                {refusal && (
                    <div role="alert" data-testid="delete-refused" className="flex flex-col gap-3 border-b border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                        <p className="font-medium">{refusal.message}</p>
                        <div className="flex shrink-0 gap-2">
                            <button
                                type="button"
                                onClick={() => setBlocked(refusal.userId, refusal.userName, true)}
                                disabled={blockingId === refusal.userId}
                                className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] bg-amber-700 px-3 text-sm font-bold text-white transition-[background-color] duration-[var(--dur-micro)] hover:bg-amber-800 active:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                            >
                                {blockingId === refusal.userId ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Ban className="h-4 w-4" aria-hidden="true" />} Block {refusal.userName}
                            </button>
                            <button type="button" onClick={() => setRefusal(null)} className="inline-flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-sm font-bold transition-[background-color] duration-[var(--dur-micro)] hover:bg-amber-100 active:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:hover:bg-amber-500/20">
                                Dismiss
                            </button>
                        </div>
                    </div>
                )}
                <div
                    className="max-h-[60dvh] min-h-[22rem] w-full overflow-auto overscroll-contain"
                    aria-label="User directory table"
                >
                    <table className="w-full min-w-[850px] border-collapse text-left">
                        <thead>
                            <tr className="border-b border-border-subtle text-sm font-bold text-muted-ink">
                                <th scope="col" className="sticky top-0 z-10 bg-surface-muted px-5 py-3">User Details</th>
                                <th scope="col" className="sticky top-0 z-10 bg-surface-muted px-5 py-3">Status, Role & Plan</th>
                                <th scope="col" className="sticky top-0 z-10 bg-surface-muted px-5 py-3">Engagement</th>
                                <th scope="col" className="sticky top-0 z-10 bg-surface-muted px-5 py-3">Activity</th>
                                <th scope="col" className="sticky top-0 z-10 bg-surface-muted px-5 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                            {filteredUsers.map((user: any) => (
                                <tr key={user.id} className="transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted/60">
                                    <td className="px-5 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted font-display text-sm font-semibold text-foreground" aria-hidden="true">
                                                {user.firstName?.[0]}{user.lastName?.[0]}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm font-bold text-foreground">{user.firstName} {user.lastName}</div>
                                                <div className="text-sm text-muted-ink">{user.email || 'No Email'}</div>
                                                <div className="text-sm tabular-nums text-muted-ink">{user.phone || 'No phone'}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-5 py-4">
                                        <div className="flex flex-wrap gap-1.5">
                                            <StatusBadge status={user.accountStatus} />
                                            <StatusBadge status={user.role} />
                                            <SubscriptionBadge premium={Boolean(user.microsoftId?.trim()) || user.subscription === 'PREMIUM'} />
                                        </div>
                                    </td>
                                    <td className="px-5 py-4 text-sm tabular-nums text-foreground">
                                        <div>{user._count?.enrollments || 0} Batches</div>
                                        <div>{user._count?.testAttempts || 0} Attempts</div>
                                    </td>
                                    <td className="px-5 py-4 text-sm">
                                        <div className="tabular-nums text-foreground" suppressHydrationWarning>
                                            {user.lastActiveAt ? new Date(user.lastActiveAt).toLocaleDateString() : 'Never'}
                                        </div>
                                        <div className="max-w-[12rem] truncate text-muted-ink" title={user.loginDevice || undefined}>
                                            {user.loginDevice || 'Unknown Device'}
                                        </div>
                                    </td>
                                    <td className="px-5 py-4 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <Link
                                                href={`/admin/users/${user.id}`}
                                                className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] border border-border-subtle px-3 text-sm font-bold text-brand transition-[background-color] duration-[var(--dur-micro)] hover:bg-surface-muted active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                                            >
                                                <Eye className="h-4 w-4" aria-hidden="true" /> Profile
                                            </Link>
                                            {user.accountStatus === 'BLOCKED' ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setBlocked(user.id, `${user.firstName} ${user.lastName}`, false)}
                                                    disabled={blockingId === user.id}
                                                    className={`${iconAction} text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10`}
                                                    title="Unblock: let them sign in again"
                                                    aria-label={`Unblock ${user.firstName} ${user.lastName}`}
                                                >
                                                    {blockingId === user.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setBlocked(user.id, `${user.firstName} ${user.lastName}`, true)}
                                                    disabled={blockingId === user.id}
                                                    className={`${iconAction} text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10`}
                                                    title="Block: stop them signing in, keep their records"
                                                    aria-label={`Block ${user.firstName} ${user.lastName}`}
                                                >
                                                    {blockingId === user.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Ban className="h-4 w-4" aria-hidden="true" />}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(user.id, `${user.firstName} ${user.lastName}`)}
                                                disabled={deletingId === user.id}
                                                className={`${iconAction} text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/10`}
                                                title="Delete: only for accounts with no records"
                                                aria-label={`Delete ${user.firstName} ${user.lastName}`}
                                            >
                                                {deletingId === user.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredUsers.length === 0 && (
                                <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-muted-ink">No users matching search criteria.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showAddModal && (
                <AddUserModal
                    onClose={() => setShowAddModal(false)}
                    onSuccess={onUserAdded || (() => {})}
                />
            )}
        </div>
    );
}
