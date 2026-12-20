'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
    LayoutDashboard,
    Users,
    ClipboardList,
    BookOpen,
    ClipboardCheck,
    Target,
    Flame,
    HeartHandshake,
    MessageSquareQuote,
    LogOut,
    Moon,
    Sun,
    Video,
    FileStack,
    CircleDollarSign,
    BarChart3,
    Bot,
    Lock,
    Search,
    PlaySquare,
    CalendarCheck,
    BellRing,
} from 'lucide-react';
import { signOut } from 'next-auth/react';

interface SidebarItemProps {
    href: string;
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
    locked?: boolean;
}

interface TeacherNavItem {
    href: string;
    icon: React.ReactNode;
    label: string;
    /** The dashboard ?tab= this item opens, when it opens one. */
    tab?: string;
    /** Other teacher routes that belong to this item, so a nested page still marks its section. */
    owns?: string[];
    premium?: boolean;
}

// The current page is an ink pill (design.md: selection is ink, yellow is only the primary action).
const SidebarItem = ({ href, icon, label, isActive, locked = false }: SidebarItemProps) => (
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
        {locked && <Lock size={14} className="shrink-0 opacity-70" aria-label="Premium feature" />}
    </Link>
);

const SECTION_LABEL = 'mb-1 px-3 text-sm font-bold text-muted-ink';

export default function TeacherSidebar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);
    const [isPremium, setIsPremium] = React.useState<boolean | null>(null);

    React.useEffect(() => {
        fetch('/api/user/status')
            .then((response) => response.ok ? response.json() : null)
            .then((data) => setIsPremium(data?.user?.subscription === 'PREMIUM'))
            .catch(() => setIsPremium(false));
    }, []);

    const dashboardHref = (tab: string) => `/teacher/dashboard?tab=${encodeURIComponent(tab)}`;

    const menuItems: TeacherNavItem[] = [
        { href: dashboardHref('Platform Overview'), icon: <LayoutDashboard size={18} />, label: 'Dashboard', tab: 'Platform Overview' },
        { href: dashboardHref('User Directory'), icon: <Users size={18} />, label: 'Batch Management', tab: 'User Directory', owns: ['/teacher/batch-management'] },
        { href: dashboardHref('Live Classes'), icon: <Video size={18} />, label: 'Live Classes', tab: 'Live Classes', premium: true },
        { href: '/teacher/lectures', icon: <PlaySquare size={18} />, label: 'Recorded Lectures', premium: true },
        { href: '/teacher/attendance', icon: <CalendarCheck size={18} />, label: 'Attendance', premium: true },
        { href: '/teacher/reminders', icon: <BellRing size={18} />, label: 'Reminders & Fees Due', premium: true },
        { href: dashboardHref('Question Bank'), icon: <BookOpen size={18} />, label: 'Question Bank', tab: 'Question Bank', owns: ['/teacher/question-bank'], premium: true },
        { href: '/teacher/question-bank/browse', icon: <Search size={18} />, label: 'Find Questions', premium: true },
        { href: dashboardHref('Test & Exam Engine'), icon: <ClipboardList size={18} />, label: 'Test & Exams', tab: 'Test & Exam Engine', owns: ['/teacher/tests'], premium: true },
        { href: '/teacher/homework', icon: <ClipboardCheck size={18} />, label: 'Written Answers', premium: true },
    ];

    const insightItems: TeacherNavItem[] = [
        { href: '/teacher/mastery', icon: <Target size={18} />, label: 'Student Mastery', premium: true },
        { href: '/teacher/heatmap', icon: <Flame size={18} />, label: 'Class Heatmap', premium: true },
        { href: '/teacher/interventions', icon: <HeartHandshake size={18} />, label: 'Interventions', premium: true },
    ];

    const toolItems: TeacherNavItem[] = [
        { href: dashboardHref('Study Materials'), icon: <FileStack size={18} />, label: 'Study Materials', tab: 'Study Materials', premium: true },
        { href: dashboardHref('Lead CRM'), icon: <Users size={18} />, label: 'Lead CRM', tab: 'Lead CRM', premium: true },
        { href: dashboardHref('Fee Management'), icon: <CircleDollarSign size={18} />, label: 'Fee Management', tab: 'Fee Management', premium: true },
        { href: dashboardHref('Reports & Export'), icon: <BarChart3 size={18} />, label: 'Reports & Export', tab: 'Reports & Export', premium: true },
        { href: dashboardHref('AI Training Content'), icon: <Bot size={18} />, label: 'AI Content', tab: 'AI Training Content', owns: ['/teacher/knowledge-base'], premium: true },
        { href: '/teacher/queries', icon: <MessageSquareQuote size={18} />, label: 'Student Doubts', premium: true },
    ];

    // Exactly one item is current. On the dashboard it is the item for the open ?tab=; elsewhere it is the item whose
    // route (or a route it owns) is the longest prefix of the path, so /teacher/question-bank/browse marks
    // "Find Questions" and not "Question Bank".
    const allItems = [...menuItems, ...insightItems, ...toolItems];
    const currentLabel = (() => {
        if (pathname === '/teacher/dashboard') {
            const tab = searchParams.get('tab') || 'Platform Overview';
            return allItems.find((item) => item.tab === tab)?.label ?? null;
        }
        let best: { label: string; length: number } | null = null;
        for (const item of allItems) {
            const routes = [...(item.tab ? [] : [item.href]), ...(item.owns ?? [])];
            for (const route of routes) {
                const hit = pathname === route || pathname.startsWith(`${route}/`);
                if (hit && (!best || route.length > best.length)) best = { label: item.label, length: route.length };
            }
        }
        return best?.label ?? null;
    })();

    const handleLogout = async () => {
        await signOut({ redirect: false });
        window.location.href = '/';
    };

    const renderGroup = (items: TeacherNavItem[]) => (
        <div className="space-y-0.5">
            {items.map((item) => (
                <SidebarItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    label={item.label}
                    locked={isPremium === false && Boolean(item.premium)}
                    isActive={item.label === currentLabel}
                />
            ))}
        </div>
    );

    return (
        <aside className="custom-scrollbar sticky top-0 flex h-screen w-72 shrink-0 flex-col overflow-y-auto border-r border-border-subtle bg-surface">
            <div className="p-5">
                <div className="mb-6 flex items-center gap-3">
                    <Link href="/" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/logo.png" alt="Sindhu's Mathswiz Classes" className="h-10 w-10 shrink-0 rounded-xl object-contain" />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-display text-sm font-semibold leading-tight text-foreground">Sindhu&apos;s Mathswiz Classes</span>
                            <span className="mt-0.5 block text-xs font-bold text-muted-ink">Teacher</span>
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

                <nav aria-label="Teacher">
                    <p className={SECTION_LABEL}>Command Center</p>
                    {renderGroup(menuItems)}

                    <p className={`${SECTION_LABEL} mt-6`}>Class Insights</p>
                    {renderGroup(insightItems)}

                    <p className={`${SECTION_LABEL} mt-6`}>Tools</p>
                    {renderGroup(toolItems)}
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
