'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { LogOut, Moon, Sun } from 'lucide-react';
import { signOut } from 'next-auth/react';

const iconButton = 'inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl px-2.5 text-sm font-bold text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export default function ParentTopBar() {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    const handleLogout = async () => {
        await signOut({ redirect: false });
        window.location.href = '/';
    };

    return (
        <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo.png" alt="Mathswiz" className="h-9 w-9 shrink-0 rounded-xl object-contain" />
                    <span className="truncate font-display text-base font-semibold text-foreground">Sindhu&apos;s Mathswiz</span>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        aria-label="Toggle dark mode"
                        className={iconButton}
                    >
                        {mounted && theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                    </button>
                    <button type="button" onClick={handleLogout} aria-label="Log Out" className={`${iconButton} hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-300`}>
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Log Out</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
