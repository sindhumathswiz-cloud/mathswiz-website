'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
    LayoutDashboard,
    FileClock,
    HelpCircle,
    PlaySquare,
    BookOpen,
    ClipboardList,
    FileText,
    BarChart3,
    Star,
    UserCircle,
    CreditCard,
    Sparkles,
    Target,
    LogOut,
    Compass,
    BookX,
    Bookmark,
    Layers,
    Trophy,
    CalendarClock,
    Swords,
    Video,
    TrendingUp,
    Sun,
    Moon,
    Medal,
    BookMarked
} from 'lucide-react';
import { signOut } from 'next-auth/react';

interface SidebarItemProps {
    href: string;
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
    badge?: string | number;
}

// The current page is an ink pill (design.md: selection is ink, yellow is only the primary action).
const SidebarItem = ({ href, icon, label, isActive, badge }: SidebarItemProps) => (
    <Link
        href={href}
        aria-current={isActive ? 'page' : undefined}
        className={`flex min-h-10 items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-bold transition-[background-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
            isActive
                ? 'bg-foreground text-background'
                : 'text-muted-ink hover:bg-surface-muted hover:text-foreground active:bg-border-subtle'
        }`}
    >
        <span className="flex min-w-0 items-center gap-3">
            <span className="shrink-0" aria-hidden>{icon}</span>
            <span className="truncate">{label}</span>
        </span>
        {badge && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${isActive ? 'bg-background text-foreground' : 'bg-rose-600 text-white'}`}>
                {badge}
            </span>
        )}
    </Link>
);

const SECTION_LABEL = 'mb-1 px-3 text-sm font-bold text-muted-ink';

export default function StudentSidebar({ active }: { active?: string }) {
    void active;
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    // Exactly one item is current. The dashboard's ?tab= sections (My Batches, Live Classes, Profile) are their own
    // items, so "Dashboard" is current only on the bare /student/dashboard. Nested pages (a test being taken, a
    // revision sheet) mark their parent section.
    const onDashboard = pathname === '/student/dashboard';
    const currentTab = onDashboard ? searchParams.get('tab') : null;
    const dashboardTab = (tab: string) => `/student/dashboard?tab=${encodeURIComponent(tab)}`;
    const within = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

    const menuItems = [
        { href: '/student/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard', isActive: onDashboard && !currentTab },
        { href: dashboardTab('batches'), icon: <BookOpen size={18} />, label: 'My Batches', isActive: onDashboard && currentTab === 'batches' },
        { href: dashboardTab('live-classes'), icon: <Video size={18} />, label: 'Live Classes', isActive: (onDashboard && currentTab === 'live-classes') || within('/student/live-classes') },
        { href: '/student/tests', icon: <ClipboardList size={18} />, label: 'My Tests', isActive: within('/student/tests') },
        { href: '/student/mock-tests', icon: <Trophy size={18} />, label: 'Mock Exams', isActive: within('/student/mock-tests') },
        { href: '/student/past-papers', icon: <FileClock size={18} />, label: 'Past Papers', isActive: within('/student/past-papers') },
        { href: '/student/lectures', icon: <PlaySquare size={18} />, label: 'Recorded Lectures', isActive: within('/student/lectures') },
        { href: '/student/doubts', icon: <HelpCircle size={18} />, label: 'My Doubts', isActive: within('/student/doubts') },
        { href: '/student/leaderboard', icon: <Medal size={18} />, label: 'Leaderboard', isActive: within('/student/leaderboard') },
        { href: '/student/challenges/class', icon: <Swords size={18} />, label: 'Class Challenge', isActive: within('/student/challenges') || within('/student/peer-challenges') },
        { href: '/student/practice', icon: <Target size={18} />, label: 'Practice Arena', isActive: within('/student/practice') || within('/student/practice-arena') },
        { href: '/student/materials', icon: <FileText size={18} />, label: 'Study Materials', isActive: within('/student/materials') || within('/student/smartbook') },
        { href: '/student/performance', icon: <BarChart3 size={18} />, label: 'Performance', isActive: within('/student/performance') },
        { href: '/student/achieve', icon: <Star size={18} />, label: 'Achieve', isActive: within('/student/achieve') },
        { href: dashboardTab('profile'), icon: <UserCircle size={18} />, label: 'Profile', isActive: onDashboard && currentTab === 'profile' },
        { href: '/student/payments', icon: <CreditCard size={18} />, label: 'Fee & Payments', isActive: within('/student/payments') || within('/student/fee-payment') },
    ];

    const learningItems = [
        { href: '/student/learning-paths', icon: <Compass size={18} />, label: 'Learning Paths' },
        { href: '/student/mastery', icon: <Target size={18} />, label: 'My Mastery' },
        { href: '/student/interventions', icon: <TrendingUp size={18} />, label: 'Support Plans' },
        { href: '/student/mistakes', icon: <BookX size={18} />, label: 'My Mistakes' },
        { href: '/student/bookmarks', icon: <Bookmark size={18} />, label: 'Bookmarks' },
        { href: '/student/revision', icon: <BookMarked size={18} />, label: 'Revision Sheets' },
        { href: '/student/flashcards', icon: <Layers size={18} />, label: 'Flashcards' },
        { href: '/student/planner', icon: <CalendarClock size={18} />, label: 'Revision Planner' },
    ];

    const handleLogout = async () => {
        await signOut({ redirect: false });
        // Use relative path to ensure we stay on the current host/port
        window.location.href = '/';
    };

    return (
        <aside className="custom-scrollbar sticky top-0 flex h-screen w-72 shrink-0 flex-col overflow-y-auto border-r border-border-subtle bg-surface">
            <div className="p-5">
                <div className="mb-6 flex items-center gap-3">
                    <Link href="/" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                        <img src="/logo.png" alt="Sindhu's Mathswiz Classes" className="h-10 w-10 shrink-0 rounded-xl object-contain" />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-display text-sm font-semibold leading-tight text-foreground">Sindhu&apos;s Mathswiz Classes</span>
                            <span className="mt-0.5 block text-xs font-bold text-muted-ink">Student</span>
                        </span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        aria-label="Toggle dark mode"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                        {mounted && theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
                    </button>
                </div>

                <nav aria-label="Student">
                    <p className={SECTION_LABEL}>Command Center</p>
                    <div className="space-y-0.5">
                        {menuItems.map((item) => (
                            <SidebarItem key={item.href} {...item} />
                        ))}
                    </div>

                    <p className={`${SECTION_LABEL} mt-6`}>Learning Loop</p>
                    <div className="space-y-0.5">
                        {learningItems.map((item) => (
                            <SidebarItem key={item.href} {...item} isActive={within(item.href)} />
                        ))}
                    </div>

                    <p className={`${SECTION_LABEL} mt-6`}>Intelligence</p>
                    <Link
                        href="/student/doubt-buddy"
                        aria-current={within('/student/doubt-buddy') ? 'page' : undefined}
                        className={`flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 transition-[background-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                            within('/student/doubt-buddy') ? 'bg-foreground text-background' : 'text-foreground hover:bg-surface-muted active:bg-border-subtle'
                        }`}
                    >
                        <Sparkles size={18} className="shrink-0" aria-hidden />
                        <span>
                            <span className="block text-sm font-bold">Doubt Buddy AI</span>
                            <span className={`block text-xs font-bold ${within('/student/doubt-buddy') ? 'opacity-80' : 'text-muted-ink'}`}>Instant Resolution</span>
                        </span>
                    </Link>
                </nav>
            </div>

            <div className="mt-auto border-t border-border-subtle p-5">
                <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-rose-50 hover:text-rose-700 active:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                >
                    <LogOut size={18} aria-hidden />
                    Log Out
                </button>
            </div>
        </aside>
    );
}
