'use client';
/* Hallmark · redesign: full · shape: app screen · theme: Hum (locked in design.md) · scope: app · student error boundary */
// Catches a failure while rendering any student page (most are server pages that read the database directly).
// It renders inside the student layout, so the sidebar stays and the student can retry or move on.
import { startTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorState, Screen, ScreenHeader } from './_components/screen';

export default function StudentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
    const router = useRouter();

    useEffect(() => { console.error(error); }, [error]);

    // refresh() re-runs the server page; reset() clears this boundary once the new render arrives.
    const retry = () => startTransition(() => { router.refresh(); reset(); });

    return (
        <Screen width="max-w-xl">
            <ScreenHeader title="Something went wrong" back={{ href: '/student/dashboard', label: 'Student dashboard' }} />
            <ErrorState message="This page could not load. Check your connection, then try again." onRetry={retry} />
        </Screen>
    );
}
