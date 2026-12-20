/* Hallmark · redesign: full · shape: app screen · theme: Hum (locked in design.md) · scope: app · student screens */
/* Shared pieces for the student screens only (a private folder: Next does not route it). One header, one panel
   recipe, one empty state, so every student screen composes the same way on the Hum system in design.md. */
import React from 'react';
import Link from 'next/link';
import { ArrowLeft, LogIn } from 'lucide-react';

/** The one card recipe from design.md: 24px radius, subtle border, surface fill, the card shadow. */
export const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
/** A row inside a panel: no border of its own, a rule between rows comes from the list's divide-y. */
export const ROW = 'flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6';
/** Small sentence-case label in the body face (replaces the old tracked-capitals kickers). */
export const LABEL = 'text-sm font-bold text-muted-ink';
/** A quiet status tag: body face, sentence case, untracked. */
export const TAG = 'inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-muted px-2.5 py-0.5 text-xs font-bold text-foreground';
/** The text link recipe: blue, underlined on hover, with a focus ring. */
export const TEXT_LINK = 'font-bold text-brand underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** The page column every student screen sits in. */
export function Screen({ children, width = 'max-w-5xl', className = '' }: { children: React.ReactNode; width?: string; className?: string }) {
    return (
        <div className="min-h-full bg-background text-foreground">
            <div className={`mx-auto ${width} px-4 py-6 sm:px-6 md:px-8 md:py-10 ${className}`}>{children}</div>
        </div>
    );
}

/** Screen title (Fredoka h1), one line under it, an optional back link above and actions to its right. */
export function ScreenHeader({ title, description, back, actions, children }: {
    title: React.ReactNode;
    description?: React.ReactNode;
    back?: { href: string; label: string };
    actions?: React.ReactNode;
    children?: React.ReactNode;
}) {
    return (
        <header className="mb-6 md:mb-8">
            {back && (
                <Link href={back.href} className={`mb-4 inline-flex min-h-11 items-center gap-2 text-sm ${TEXT_LINK}`}>
                    <ArrowLeft className="h-4 w-4" aria-hidden /> {back.label}
                </Link>
            )}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <h1 className="font-display text-3xl font-semibold text-foreground">{title}</h1>
                    {description && <p className="mt-1.5 max-w-2xl text-base text-muted-ink">{description}</p>}
                </div>
                {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
            </div>
            {children}
        </header>
    );
}

/** Empty state: what belongs here and, when the screen has one, the action that fills it. */
export function EmptyState({ icon: Icon, title, detail, action }: {
    icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
    title: React.ReactNode;
    detail?: React.ReactNode;
    action?: React.ReactNode;
}) {
    return (
        <div className="dashboard-empty">
            {Icon && <Icon className="mx-auto mb-3 h-8 w-8 text-muted-ink" aria-hidden />}
            <p className="text-base font-bold text-foreground">{title}</p>
            {detail && <p className="mx-auto mt-1 max-w-md">{detail}</p>}
            {action && <div className="mt-5 flex justify-center">{action}</div>}
        </div>
    );
}

/** Loading: a skeleton in the shape of a list of rows. */
export function RowsSkeleton({ rows = 4, label = 'Loading' }: { rows?: number; label?: string }) {
    return (
        <div className={`${PANEL} divide-y divide-border-subtle`} role="status" aria-label={label}>
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex items-center justify-between gap-4 px-6 py-5">
                    <div className="w-full max-w-sm space-y-2">
                        <div className="h-4 w-2/3 rounded-full bg-surface-muted motion-safe:animate-pulse" />
                        <div className="h-3 w-1/3 rounded-full bg-surface-muted motion-safe:animate-pulse" />
                    </div>
                    <div className="h-10 w-28 shrink-0 rounded-[var(--radius-control)] bg-surface-muted motion-safe:animate-pulse" />
                </div>
            ))}
        </div>
    );
}

/** A failed load: what broke and the one thing to do about it. */
export function ErrorState({ message, onRetry }: { message: React.ReactNode; onRetry?: () => void }) {
    return (
        <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <p className="font-bold">{message}</p>
            {onRetry && <button type="button" onClick={onRetry} className="app-secondary mt-4">Try again</button>}
        </div>
    );
}

/** fetch + JSON that rejects on a network failure or a non-OK status, so a screen can show its error state
 *  instead of an empty one. Plain function: safe to import from client screens. */
export async function getJson<T = any>(url: string, init?: RequestInit): Promise<T> {
    const response = await fetch(url, init);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response.json() as Promise<T>;
}

/** Shown by a server page that finds no signed-in user (the session expired between the layout and the page). */
export function SignedOut() {
    return (
        <Screen width="max-w-xl">
            <EmptyState
                icon={LogIn}
                title="Please log in"
                detail="Your session has ended. Sign in again to see this page."
                action={<Link href="/login" className="app-primary">Sign in</Link>}
            />
        </Screen>
    );
}
