import React from 'react';
import { Hammer, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface UnderDevelopmentProps {
    featureName?: string;
}

export default function UnderDevelopment({ featureName = "This Feature" }: UnderDevelopmentProps) {
    return (
        <div className="min-h-full bg-background px-4 py-10 sm:px-6 md:px-8">
            <div className="mx-auto max-w-xl rounded-3xl border border-border-subtle bg-surface p-8 shadow-[var(--shadow-card)]">
                <Hammer className="mb-4 h-8 w-8 text-muted-ink" aria-hidden="true" />
                <h1 className="font-display text-3xl font-semibold text-foreground">
                    Under Construction
                </h1>
                <p className="mt-3 text-lg text-muted-ink">
                    We are currently building <span className="font-bold text-foreground">{featureName}</span> for the upcoming batch.
                </p>
                <Link href="/" className="app-secondary mt-6">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to Home
                </Link>
            </div>
        </div>
    );
}
