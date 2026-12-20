'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trophy, ArrowRight } from 'lucide-react';

export default function LeaderboardRankSummary() {
    const [state, setState] = useState<{ enabled: boolean; optedIn: boolean; userRank: number | null; totalStudents: number } | null>(null);

    useEffect(() => {
        fetch('/api/student/leaderboard')
            .then((res) => res.json())
            .then((data) => {
                if (data.success) setState({ enabled: data.enabled, optedIn: data.optedIn, userRank: data.userRank, totalStudents: data.totalStudents });
            })
            .catch(() => {});
    }, []);

    if (!state || !state.enabled) return null;

    return (
        <Link
            href="/student/leaderboard"
            className="flex items-center justify-between gap-3 rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] transition-[border-color,background-color] duration-[var(--dur-micro)] hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-muted"
        >
            <div className="flex items-center gap-3">
                <Trophy className="h-7 w-7 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                <div>
                    <p className="text-sm font-bold text-muted-ink">Batch Leaderboard</p>
                    <p className="font-bold text-foreground">
                        {state.optedIn && state.userRank
                            ? `You're ranked #${state.userRank} of ${state.totalStudents}`
                            : "You haven't opted in yet"}
                    </p>
                </div>
            </div>
            <ArrowRight className="h-5 w-5 text-muted-ink" aria-hidden="true" />
        </Link>
    );
}
