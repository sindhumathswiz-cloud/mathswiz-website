'use client';

import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

export default function PointsSummaryCard() {
    const [totalPoints, setTotalPoints] = useState<number | null>(null);

    useEffect(() => {
        fetch('/api/student/points-summary')
            .then((res) => res.json())
            .then((data) => setTotalPoints(typeof data.totalPoints === 'number' ? data.totalPoints : 0))
            .catch(() => {});
    }, []);

    if (totalPoints === null) return null;

    return (
        <div className="flex items-center gap-3 rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)]">
            <Zap className="h-7 w-7 text-amber-600 dark:text-amber-300" aria-hidden="true" />
            <div>
                <p className="text-sm font-bold text-muted-ink">Total Points</p>
                <p className="font-display text-2xl font-semibold text-foreground tabular-nums">{totalPoints.toLocaleString('en-IN')}</p>
            </div>
        </div>
    );
}
