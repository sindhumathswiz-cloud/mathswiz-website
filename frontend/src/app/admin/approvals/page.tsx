'use client';

import { useEffect, useState } from 'react';
import { Check, X, Loader2, Users, UserCheck, UserX } from 'lucide-react';
import { toast } from 'react-hot-toast';

const ROLE_LABELS: Record<string, string> = { ALL: 'All', STUDENT: 'Students', TEACHER: 'Teachers', PARENT: 'Parents' };

export default function AdminApprovalsPage() {
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('ALL');

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const fetchPendingUsers = async () => {
    try {
      const res = await fetch('/api/admin/users/pending');
      const data = await res.json();
      if (data.users) setPendingUsers(data.users);
    } catch (e) {
      toast.error('Failed to load pending users');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (userId: string, status: 'APPROVED' | 'BLOCKED') => {
    setProcessing(userId);
    try {
      const res = await fetch('/api/admin/users/pending', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, status }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(status === 'APPROVED' ? 'User approved' : 'User rejected');
        fetchPendingUsers();
      } else {
        toast.error('Action failed');
      }
    } catch (e) {
      toast.error('Network error');
    } finally {
      setProcessing(null);
    }
  };

  const filteredUsers = filter === 'ALL' 
    ? pendingUsers 
    : pendingUsers.filter(u => u.role === filter);

  const roleCounts = {
    ALL: pendingUsers.length,
    STUDENT: pendingUsers.filter(u => u.role === 'STUDENT').length,
    TEACHER: pendingUsers.filter(u => u.role === 'TEACHER').length,
    PARENT: pendingUsers.filter(u => u.role === 'PARENT').length,
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8" aria-busy="true" aria-label="Loading pending approvals">
        <div className="h-9 w-64 rounded-xl bg-surface-muted" />
        <div className="divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-surface">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <div className="h-10 w-10 rounded-full bg-surface-muted" />
              <div className="h-4 w-48 rounded bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-foreground">Account Approvals</h1>
        <p className="mt-1 text-muted-ink">Review and approve pending user registrations</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by role">
        {['ALL', 'STUDENT', 'TEACHER', 'PARENT'].map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => setFilter(role)}
            aria-pressed={filter === role}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-[background-color,border-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              filter === role
                ? 'border-foreground bg-foreground text-background'
                : 'border-border-subtle bg-surface text-foreground hover:bg-surface-muted active:bg-border-subtle'
            }`}
          >
            {ROLE_LABELS[role]} <span className="tabular-nums opacity-75">{roleCounts[role as keyof typeof roleCounts]}</span>
          </button>
        ))}
      </div>

      {filteredUsers.length === 0 ? (
        <div className="dashboard-empty">
          <Users className="mx-auto mb-3 h-10 w-10 text-slate-400" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-foreground">No pending approvals</h3>
          <p className="mt-1">All user accounts have been reviewed</p>
        </div>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
          {filteredUsers.map((user) => (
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
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-ink">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      user.role === 'TEACHER' ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200' :
                      user.role === 'PARENT' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' :
                      'bg-surface-muted text-foreground'
                    }`}>
                      {user.role.charAt(0) + user.role.slice(1).toLowerCase()}
                    </span>
                    {user.mobileNumber && <span className="tabular-nums">{user.mobileNumber}</span>}
                    {user.class && <span>{user.class}</span>}
                    <span>Registered {new Date(user.createdAt).toLocaleDateString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAction(user.id, 'APPROVED')}
                  disabled={processing === user.id}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-control)] bg-emerald-700 px-4 text-sm font-bold text-white transition-[background-color] duration-[var(--dur-micro)] hover:bg-emerald-800 active:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {processing === user.id ? (
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  )}
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(user.id, 'BLOCKED')}
                  disabled={processing === user.id}
                  className="app-secondary min-h-10 text-rose-700 hover:text-rose-800 dark:text-rose-300"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
