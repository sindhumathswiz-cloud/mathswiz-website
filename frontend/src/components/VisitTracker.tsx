'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { isTrackedPath } from '@/lib/visits';

/**
 * Counts each view of a public page (POST /api/visits), for the admin's Visitors screen. The referrer is sent with the
 * first page only: after that the browser keeps reporting the original one on every in-site move. Browsers that ask
 * not to be tracked (Global Privacy Control, Do Not Track) are not counted.
 */
export default function VisitTracker() {
    const pathname = usePathname();
    const first = useRef(true);

    useEffect(() => {
        const entry = first.current;
        first.current = false;
        const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
        if (!pathname || !isTrackedPath(pathname) || nav.globalPrivacyControl || nav.doNotTrack === '1') return;
        const body = JSON.stringify({ path: pathname, entry, referrer: entry ? document.referrer : '' });
        if (!navigator.sendBeacon?.('/api/visits', new Blob([body], { type: 'application/json' }))) {
            fetch('/api/visits', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
        }
    }, [pathname]);

    return null;
}
