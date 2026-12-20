'use client';

import Link from 'next/link';
import { Crown, LockKeyhole } from 'lucide-react';

export function PremiumBanner({ audience }: { audience: "student" | "teacher" }) {
    return (
        <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
            <div>
                <p className="flex items-center gap-2 font-bold text-foreground"><Crown className="h-4 w-4 text-primary-edge" aria-hidden="true" /> Free account: explore the full {audience} dashboard</p>
                <p className="mt-1 text-sm text-muted-ink">Premium tools and full-course content stay visible with a lock, so you can see exactly what a subscription adds.</p>
            </div>
            <Link href="/pricing" className="app-secondary shrink-0">View plans</Link>
        </div>
    );
}

export function PremiumFeatureNotice({ title, description, freeAlternative }: { title: string; description: string; freeAlternative?: React.ReactNode }) {
    return (
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-dashed border-border-subtle bg-surface-muted p-8 text-center">
            <LockKeyhole className="mb-3 h-6 w-6 text-muted-ink" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-foreground">{title}</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted-ink">{description}</p>
            {freeAlternative && <div className="mt-5">{freeAlternative}</div>}
            <Link href="/pricing" className="app-primary mt-5">See premium plans</Link>
        </div>
    );
}
