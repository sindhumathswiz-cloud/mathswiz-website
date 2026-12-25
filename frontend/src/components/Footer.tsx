'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Facebook, Instagram, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import type { PageText } from '@/lib/site-text';
import { PUBLIC_NAV } from '@/components/Navbar';

/**
 * The public site's footer: the logo and name set large, the site's pages, how to reach Sindhu, and the legal line.
 * Its wording, contact details and social links are set in the website editor (Footer and contact), passed in by
 * the root layout.
 */
export default function Footer({ text }: { text: PageText<'footer'> }) {
    const pathname = usePathname();

    if (pathname?.startsWith('/admin') || pathname?.startsWith('/teacher') || pathname?.startsWith('/student') || pathname?.startsWith('/parent')) {
        return null;
    }

    const institutionName = "Sindhu's Mathswiz";
    const instituteSubtext = 'Classes';
    const logoUrl = '/logo.png';
    const { phone, email } = text;
    const social = { facebook: text.facebook, instagram: text.instagram, youtube: text.youtube };
    const fullName = `${institutionName} ${instituteSubtext}`.trim();

    return (
        <footer data-theme="hum" className="hm hm-footer">
            <div className="hm-footer__paper">
                <div className="hm-container">
                    <div className="hm-footer__mast">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={logoUrl} alt="" width={72} height={72} />
                        <p className="hm-footer__name">{fullName}</p>
                        <p className="hm-footer__about">
                            {text.about}
                        </p>
                    </div>

                    <div className="hm-footer__cols">
                        <div>
                            <h2>The site</h2>
                            <ul>
                                {PUBLIC_NAV.map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}
                                <li><Link href="/#enquire">Ask about joining</Link></li>
                            </ul>
                        </div>
                        <div>
                            <h2>Students and parents</h2>
                            <ul>
                                <li><Link href="/register">Create an account</Link></li>
                                <li><Link href="/login">Log in</Link></li>
                                <li><Link href="/privacy">Privacy</Link></li>
                                {social.facebook && <li><a href={social.facebook} rel="noopener noreferrer"><Facebook aria-hidden />Facebook</a></li>}
                                {social.instagram && <li><a href={social.instagram} rel="noopener noreferrer"><Instagram aria-hidden />Instagram</a></li>}
                                {social.youtube && <li><a href={social.youtube} rel="noopener noreferrer"><Youtube aria-hidden />YouTube</a></li>}
                            </ul>
                        </div>
                        <div>
                            <h2>Reach Sindhu</h2>
                            <address>
                                <span className="hm-footer__addr"><MapPin aria-hidden />{text.address}</span>
                                <a href={`tel:${phone.split('/')[0].replace(/[^\d+]/g, '')}`}><Phone aria-hidden /><span className="num">{phone}</span></a>
                                <a href={`mailto:${email}`}><Mail aria-hidden />{email}</a>
                            </address>
                        </div>
                    </div>

                    <div className="hm-footer__legal">
                        <p>&copy; {new Date().getFullYear()} {fullName}. All rights reserved.</p>
                        <p>{text.legal}</p>
                    </div>
                </div>
            </div>
        </footer>
    );
}
