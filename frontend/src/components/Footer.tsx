'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Facebook, Instagram, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { DEFAULT_CONTACT } from '@/lib/site-contact';
import { PUBLIC_NAV } from '@/components/Navbar';

/**
 * The public site's footer: the logo and name set large, the site's pages, how to reach Sindhu, and the legal line.
 * About text, contact details, social links and colours set in the website editor override the defaults.
 */
export default function Footer() {
    const pathname = usePathname();
    const [branding, setBranding] = useState<any>(null);

    useEffect(() => {
        fetch('/api/site-page/home')
            .then(res => res.json())
            .then(data => { if (data?.content) setBranding(data.content); })
            .catch(() => { });
    }, []);

    if (pathname?.startsWith('/admin') || pathname?.startsWith('/teacher') || pathname?.startsWith('/student') || pathname?.startsWith('/parent')) {
        return null;
    }

    const institutionName = branding?.globalSettings?.instituteName || "Sindhu's Mathswiz";
    const instituteSubtext = branding?.globalSettings?.instituteSubtext || 'Classes';
    const logoUrl = branding?.globalSettings?.logoUrl || '/logo.png';
    const footerData = branding?.content?.footer;
    const style = footerData?.style || {};
    const contact = footerData?.contact || {};
    const phone: string = contact.phone || DEFAULT_CONTACT.phone;
    const email: string = contact.email || DEFAULT_CONTACT.email;
    const social = footerData?.socialLinks || {};
    const fullName = `${institutionName} ${instituteSubtext}`.trim();

    return (
        <footer data-theme="hum" className="hm hm-footer">
            <div className="hm-footer__paper" style={{ backgroundColor: style.backgroundColor || undefined, color: style.textColor || undefined }}>
                <div className="hm-container">
                    <div className="hm-footer__mast">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={logoUrl} alt="" width={72} height={72} />
                        <p className="hm-footer__name">{fullName}</p>
                        <p className="hm-footer__about">
                            {footerData?.aboutText || 'Class 11 and 12 maths for the CBSE boards, JEE, NDA and CUET, taught by Sindhu in small batches, with practice, tests and progress in one app.'}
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
                                <li><Link href="/register">Join a batch</Link></li>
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
                                <span className="hm-footer__addr"><MapPin aria-hidden />{contact.address || DEFAULT_CONTACT.address}</span>
                                <a href={`tel:${phone.split('/')[0].replace(/[^\d+]/g, '')}`}><Phone aria-hidden /><span className="num">{phone}</span></a>
                                <a href={`mailto:${email}`}><Mail aria-hidden />{email}</a>
                            </address>
                        </div>
                    </div>

                    <div className="hm-footer__legal">
                        <p>&copy; {new Date().getFullYear()} {fullName}. All rights reserved.</p>
                        <p>Fees are paid by UPI and confirmed by Sindhu.</p>
                    </div>
                </div>
            </div>
        </footer>
    );
}
