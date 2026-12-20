'use client';

import React, { useState } from 'react';
import { Users, Plus, RefreshCw, CheckCircle, Info, ExternalLink, BookOpen, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Batch {
    id: string;
    name: string;
    code: string;
    class: string;
    microsoftTeamId: string | null;
    oneNoteUrl: string | null;
    _count: { enrollments: number };
}

interface Props {
    initialBatches: Batch[];
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const TH = 'px-4 py-3 text-left text-sm font-bold text-muted-ink';

export default function BatchManagementClient({ initialBatches }: Props) {
    const [batches, setBatches] = useState<Batch[]>(initialBatches);
    const [isSyncing, setIsSyncing] = useState(false);

    const handleSyncTeams = async () => {
        setIsSyncing(true);
        try {
            const res = await fetch('/api/admin/teams/sync', { method: 'POST' });
            const data = await res.json();

            if (res.ok) {
                toast.success(data.message || 'Microsoft Teams synced successfully!');
                // Refresh data (simple page reload or fetch again)
                window.location.reload();
            } else {
                toast.error(data.error || 'Failed to sync Teams');
            }
        } catch (error) {
            toast.error('An error occurred during sync');
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="font-display text-3xl font-semibold text-foreground">Batch & Roster Management</h1>
                    <p className="mt-1 text-muted-ink">Create batches, manage enrollments, and sync with Microsoft Teams.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {/* No handler yet: kept as it was, listed for the owner. */}
                    <button type="button" className="app-secondary">
                        <Plus className="h-4 w-4" aria-hidden />
                        Create Manual Batch
                    </button>
                    <button type="button" onClick={handleSyncTeams} disabled={isSyncing} className="app-primary">
                        {isSyncing ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
                        Sync Microsoft Teams
                    </button>
                </div>
            </header>

            {batches.length === 0 ? (
                <div className="dashboard-empty">
                    <Users className="mx-auto mb-3 h-8 w-8" aria-hidden />
                    <h2 className="font-display text-xl font-semibold text-foreground">No Batches Found</h2>
                    <p className="mx-auto mt-2 max-w-xs">Get started by syncing your Microsoft Teams or creating a manual batch.</p>
                </div>
            ) : (
                <section aria-label="Batches" className={`${PANEL} overflow-x-auto`}>
                    <table className="min-w-full divide-y divide-border-subtle">
                        <thead>
                            <tr>
                                <th scope="col" className={TH}>Batch</th>
                                <th scope="col" className={TH}>Code</th>
                                <th scope="col" className={`${TH} text-right`}>Students</th>
                                <th scope="col" className={TH}>Status</th>
                                <th scope="col" className={`${TH} text-right`}><span className="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                            {batches.map((batch) => (
                                <tr key={batch.id} className="transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted">
                                    <td className="px-4 py-3">
                                        <h3 className="font-bold text-foreground">{batch.name}</h3>
                                        {batch.class && <p className="text-sm text-muted-ink">{batch.class}</p>}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3">
                                        <span className="rounded-lg bg-surface-muted px-2 py-1 font-mono text-sm font-bold text-foreground">{batch.code}</span>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-foreground">{batch._count.enrollments}</td>
                                    <td className="whitespace-nowrap px-4 py-3">
                                        <span className="flex flex-wrap gap-2">
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm font-bold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                <CheckCircle className="h-3.5 w-3.5" aria-hidden /> Active
                                            </span>
                                            {batch.microsoftTeamId && (
                                                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-sm font-bold text-brand dark:bg-brand/15">MS Teams Synced</span>
                                            )}
                                        </span>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2">
                                        <div className="flex justify-end gap-2">
                                            {batch.oneNoteUrl && (
                                                <a href={batch.oneNoteUrl} target="_blank" rel="noopener noreferrer" className="app-secondary min-h-10 px-3">
                                                    <BookOpen className="h-4 w-4" aria-hidden /> Open Class Notebook
                                                </a>
                                            )}
                                            {/* No handler yet: kept as it was, listed for the owner. */}
                                            <button type="button" className="app-secondary min-h-10 px-3">
                                                Manage Roster <ExternalLink className="h-4 w-4" aria-hidden />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            )}

            <aside className="flex gap-3 rounded-3xl border border-border-subtle bg-surface-muted p-5 text-foreground">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
                <div>
                    <h2 className="font-bold">Pro-Tip for MS Teams Admins</h2>
                    <p className="mt-1 text-sm text-muted-ink">To sync new members from a Team, simply click the &quot;Sync Microsoft Teams&quot; button again. Existing roster data will be preserved while new students are auto-onboarded.</p>
                </div>
            </aside>
        </div>
    );
}
