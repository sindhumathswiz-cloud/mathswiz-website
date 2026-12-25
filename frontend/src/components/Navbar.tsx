'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useSession, signOut } from 'next-auth/react';

/**
 * The public site's navbar: the logo and name, the five places a visitor goes, Log in and Join a batch. It is a cut
 * paper sheet (styles in app/public-site.css, under .hm). The student, teacher, parent and admin areas carry their own
 * shells, so it hides itself there.
 */

export const PUBLIC_NAV = [
    { label: 'Batches', href: '/#batches' },
    { label: 'Courses', href: '/exams' },
    { label: 'Fees', href: '/pricing' },
    { label: 'Free preview', href: '/free-preview' },
    { label: 'Resources', href: '/resources' },
];

function dashboardFor(role: string | undefined) {
    if (role === 'ADMIN') return '/admin/dashboard';
    if (role === 'TEACHER') return '/teacher/dashboard';
    return '/student/dashboard';
}

export default function Navbar() {
    const { data: session } = useSession();
    const [isOpen, setIsOpen] = useState(false);
    const pathname = usePathname();
    const [branding, setBranding] = useState<any>(null);

    useEffect(() => {
        // The logo and the institute's name come from the website editor's settings for the home page.
        fetch('/api/site-page/home')
            .then(res => res.json())
            .then(data => { if (data) setBranding(data); })
            .catch(() => { });
    }, []);

    const handleLogout = async () => {
        await signOut({ redirect: false });
        window.location.href = '/';
    };

    const institutionName = branding?.globalSettings?.instituteName || "Sindhu's Mathswiz";
    const configuredSubtext = branding?.globalSettings?.instituteSubtext || 'Classes';
    const instituteSubtext = configuredSubtext.replace(/\s*for\s+jee\s*(?:&|and)\s*boards?\b/ig, '').trim();
    const logoUrl = branding?.globalSettings?.logoUrl || '/logo.png';

    if (pathname?.startsWith('/admin') || pathname?.startsWith('/teacher') || pathname?.startsWith('/student') || pathname?.startsWith('/parent')) {
        return null;
    }

    const current = (href: string) => (href === pathname ? 'page' : undefined);
    const dashboard = dashboardFor((session?.user as any)?.role);

    return (
        <header data-theme="hum" className="hm hm-nav">
            <div className="hm-nav__sheet">
                <nav aria-label="Main" className="hm-container">
                    <div className="hm-nav__bar">
                        <Link href="/" className="hm-brand">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={logoUrl} alt="" width={52} height={52} />
                            <span>
                                <span className="hm-brand__name">{institutionName}</span>
                                {instituteSubtext && <span className="hm-brand__sub">{instituteSubtext}</span>}
                            </span>
                        </Link>

                        <ul className="hm-nav__links">
                            {PUBLIC_NAV.map(item => (
                                <li key={item.href}><Link href={item.href} className="hm-nav__link" aria-current={current(item.href)}>{item.label}</Link></li>
                            ))}
                        </ul>

                        <div className="hm-nav__actions">
                            {!session ? (
                                <>
                                    <Link href="/login" className="hm-nav__link hm-nav__desk">Log in</Link>
                                    <Link href="/register" className="hm-btn hm-btn--primary hm-btn--small hm-nav__desk">Join a batch</Link>
                                </>
                            ) : (
                                <>
                                    <Link href={dashboard} className="hm-btn hm-btn--small hm-nav__desk">My dashboard</Link>
                                    <button type="button" onClick={handleLogout} className="hm-nav__link hm-textbtn hm-nav__desk">Log out</button>
                                </>
                            )}
                            <button
                                type="button"
                                className="hm-nav__toggle"
                                aria-expanded={isOpen}
                                aria-controls="hm-nav-menu"
                                aria-label={isOpen ? 'Close the menu' : 'Open the menu'}
                                onClick={() => setIsOpen(open => !open)}
                            >
                                {isOpen ? <X width={24} height={24} /> : <Menu width={24} height={24} />}
                            </button>
                        </div>
                    </div>

                    <div id="hm-nav-menu" className="hm-nav__menu" data-open={isOpen}>
                        <ul>
                            {PUBLIC_NAV.map(item => (
                                <li key={item.href}><Link href={item.href} className="hm-nav__link" aria-current={current(item.href)} onClick={() => setIsOpen(false)}>{item.label}</Link></li>
                            ))}
                        </ul>
                        <div className="hm-nav__menu-actions">
                            {!session ? (
                                <>
                                    <Link href="/login" className="hm-btn hm-btn--block" onClick={() => setIsOpen(false)}>Log in</Link>
                                    <Link href="/register" className="hm-btn hm-btn--primary hm-btn--block" onClick={() => setIsOpen(false)}>Join a batch</Link>
                                </>
                            ) : (
                                <>
                                    <Link href={dashboard} className="hm-btn hm-btn--block" onClick={() => setIsOpen(false)}>My dashboard</Link>
                                    <button type="button" onClick={handleLogout} className="hm-btn hm-btn--block">Log out</button>
                                </>
                            )}
                        </div>
                    </div>
                </nav>
            </div>
        </header>
    );
}
