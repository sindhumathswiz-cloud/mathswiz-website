'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
    LayoutDashboard,
    Users,
    Target,
    TrendingUp,
    ClipboardList,
    DollarSign,
    FileSpreadsheet,
    Sparkles,
    CheckSquare,
    BookOpen,
    FileStack,
    Library,
    Globe,
    Eye,
    AlertTriangle,
    LogOut,
    Moon,
    Sun,
    Send,
    Search,
    Percent, Video, Layers } from 'lucide-react';
import { signOut } from 'next-auth/react';

interface SidebarItemProps {
    href: string;
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
}

// One row per destination. The current one is an ink pill (design.md: selection is ink, yellow is only the primary action).
const SidebarItem = ({ href, icon, label, isActive }: SidebarItemProps) => (
    <Link
        href={href}
        aria-current={isActive ? 'page' : undefined}
        className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold transition-[background-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
            isActive
                ? 'bg-foreground text-background'
                : 'text-muted-ink hover:bg-surface-muted hover:text-foreground active:bg-border-subtle'
        }`}
    >
        <span aria-hidden="true" className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
    </Link>
);

// /admin/ingestion only redirects to the bulk importer, so the importer counts as that menu item.
const PAGE_ALIASES: Record<string, string> = { '/admin/question-bank/bulk-import': '/admin/ingestion' };

export default function AdminSidebar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);

    const onDashboard = pathname === '/admin/dashboard';
    const currentTab = onDashboard ? (searchParams.get('tab') || 'Platform Overview') : null;
    // A user's own page sits under the User Directory section.
    const onUserPage = pathname.startsWith('/admin/users/');

    // Sections rendered inside AdminDashboardClient (no dedicated route of their
    // own) are reached via a `tab` query param on /admin/dashboard.
    const dashboardTab = (tab: string) => `/admin/dashboard?tab=${encodeURIComponent(tab)}`;

    const overviewItem = { href: '/admin/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard', isActive: onDashboard && currentTab === 'Platform Overview' };

    const sectionItems = [
        { href: dashboardTab('Batches'), icon: <Layers size={18} />, label: 'Batches', tab: 'Batches' },
        { href: dashboardTab('Live Classes'), icon: <Video size={18} />, label: 'Live Classes', tab: 'Live Classes' },
        { href: dashboardTab('User Directory'), icon: <Users size={18} />, label: 'User Directory', tab: 'User Directory' },
        { href: dashboardTab('Lead CRM'), icon: <Target size={18} />, label: 'Lead CRM', tab: 'Lead CRM' },
        { href: dashboardTab('Question Bank'), icon: <TrendingUp size={18} />, label: 'Question Analytics', tab: 'Question Bank' },
        { href: dashboardTab('Test & Exam Engine'), icon: <ClipboardList size={18} />, label: 'Test & Exam Engine', tab: 'Test & Exam Engine' },
        { href: dashboardTab('Fee Management'), icon: <DollarSign size={18} />, label: 'Fee Management', tab: 'Fee Management' },
        { href: dashboardTab('Reports & Export'), icon: <FileSpreadsheet size={18} />, label: 'Reports & Export', tab: 'Reports & Export' },
        { href: dashboardTab('System Features'), icon: <Sparkles size={18} />, label: 'System Features', tab: 'System Features' },
    ].map((item) => ({ ...item, isActive: (onDashboard && currentTab === item.tab) || (onUserPage && item.tab === 'User Directory') }));

    const pages = [
        { href: '/admin/approvals', icon: <CheckSquare size={18} />, label: 'Approvals' },
        { href: '/admin/flagged-questions', icon: <AlertTriangle size={18} />, label: 'Flagged Questions' },
        { href: '/admin/question-bank', icon: <BookOpen size={18} />, label: 'Question Bank' },
        { href: '/admin/question-bank/browse', icon: <Search size={18} />, label: 'Find Questions' },
        { href: '/admin/ingestion', icon: <FileStack size={18} />, label: 'Book Ingestion' },
        { href: '/admin/content-sync', icon: <Send size={18} />, label: 'Publish to Live' },
        { href: '/admin/percentile-tables', icon: <Percent size={18} />, label: 'Percentile Tables' },
        { href: '/admin/curriculum', icon: <Library size={18} />, label: 'Curriculum Manager' },
        { href: '/admin/knowledge-base', icon: <Library size={18} />, label: 'Knowledge Base' },
        { href: '/admin/manage-website', icon: <Globe size={18} />, label: 'Website Text' },
        { href: '/admin/visitors', icon: <Eye size={18} />, label: 'Visitors' },
    ];
    // Exactly one current item: the page whose address is the longest match for where we are, so the book
    // pages under /admin/question-bank/books mark Question Bank and the finder marks only Find Questions.
    const here = Object.entries(PAGE_ALIASES).find(([from]) => pathname.startsWith(from))?.[1] ?? pathname;
    const currentPage = pages
        .filter((p) => here === p.href || here.startsWith(`${p.href}/`))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href;
    const pageItems = pages.map((item) => ({ ...item, isActive: item.href === currentPage }));

    const handleLogout = async () => {
        await signOut({ redirect: false });
        window.location.href = '/';
    };

    const dark = mounted && theme === 'dark';

    return (
        <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-border-subtle bg-surface custom-scrollbar">
            <div className="flex items-center gap-3 px-4 pb-4 pt-5">
                <Link href="/" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo.png" alt="Sindhu's Mathswiz Classes" className="h-9 w-9 shrink-0 rounded-xl object-contain" />
                    <div className="min-w-0 flex-1">
                        <h2 className="truncate font-display text-sm font-semibold leading-tight text-foreground">Sindhu&apos;s Mathswiz Classes</h2>
                        <span className="mt-0.5 block text-xs font-bold text-muted-ink">Admin</span>
                    </div>
                </Link>
                <button
                    type="button"
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    aria-label="Toggle dark mode"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                    {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                </button>
            </div>

            <nav aria-label="Admin" className="flex-1 px-3 pb-6">
                <SidebarItem {...overviewItem} />

                <p className="mb-1 mt-5 px-3 text-xs font-bold text-muted-ink">Dashboard sections</p>
                <div className="space-y-0.5">
                    {sectionItems.map((item) => (
                        <SidebarItem key={item.label} {...item} />
                    ))}
                </div>

                <p className="mb-1 mt-5 px-3 text-xs font-bold text-muted-ink">Admin pages</p>
                <div className="space-y-0.5">
                    {pageItems.map((item) => (
                        <SidebarItem key={item.href} {...item} />
                    ))}
                </div>
            </nav>

            <div className="border-t border-border-subtle p-3">
                <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-rose-50 hover:text-rose-700 active:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                >
                    <LogOut size={18} aria-hidden="true" />
                    Log Out
                </button>
            </div>
        </aside>
    );
}
