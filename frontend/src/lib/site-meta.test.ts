// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sitePage = { findMany: vi.fn() };
vi.mock('@/lib/prisma', () => ({ default: { sitePage } }));

import { organizationJsonLd, pageMetadata, PUBLIC_PAGES, siteUrl } from './site-meta';
import { DEFAULT_CONTACT } from './site-contact';

describe('site metadata', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the live address, or CANONICAL_HOST when it is set', () => {
    vi.stubEnv('CANONICAL_HOST', '');
    expect(siteUrl()).toBe('https://www.sindhusmathswizclasses.com');
    vi.stubEnv('CANONICAL_HOST', 'WWW.Example.in ');
    expect(siteUrl()).toBe('https://www.example.in');
  });

  it('gives each public page its own title, description and canonical address', () => {
    expect(pageMetadata('/pricing')).toMatchObject({ title: 'Fees and plans', alternates: { canonical: '/pricing' }, openGraph: { url: '/pricing' } });
    // The home page's title is not run through the "%s | site name" template.
    expect(pageMetadata('/').title).toEqual({ absolute: "Sindhu's Mathswiz Classes: Class 11 & 12 Mathematics, the backbone of every exam" });
    expect(() => pageMetadata('/nowhere')).toThrow();
  });

  it('keeps descriptions to a length search results show in full, and no page twice', () => {
    for (const p of PUBLIC_PAGES) expect(p.description.length, p.path).toBeLessThanOrEqual(230);
    expect(new Set(PUBLIC_PAGES.map((p) => p.path)).size).toBe(PUBLIC_PAGES.length);
  });

  it('describes the institute for Google with the footer\'s contact details', () => {
    expect(organizationJsonLd()).toMatchObject({
      '@type': 'EducationalOrganization', telephone: '+918919057248', email: DEFAULT_CONTACT.email,
      address: { addressLocality: 'Secunderabad', postalCode: '500087', addressCountry: 'IN' },
      founder: { name: 'Sindhu Nair' },
    });
    expect(organizationJsonLd({ address: 'Plot 4, Kompally, Hyderabad' }).address).toEqual({ '@type': 'PostalAddress', streetAddress: 'Plot 4, Kompally, Hyderabad', addressCountry: 'IN' });
  });
});

describe('sitemap.xml and robots.txt', () => {
  beforeEach(() => {
    vi.resetModules();
    sitePage.findMany.mockReset();
    vi.stubEnv('CANONICAL_HOST', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('lists the public pages and the published pages made in the website editor', async () => {
    sitePage.findMany.mockResolvedValue([{ slug: 'about-us', updatedAt: new Date('2026-12-01') }, { slug: 'pricing', updatedAt: new Date() }]);
    const { default: sitemap } = await import('@/app/sitemap');
    const urls = (await sitemap()).map((e) => e.url);

    expect(urls[0]).toBe('https://www.sindhusmathswizclasses.com');
    expect(urls).toContain('https://www.sindhusmathswizclasses.com/register');
    expect(urls).toContain('https://www.sindhusmathswizclasses.com/about-us');
    expect(urls.filter((u) => u.endsWith('/pricing'))).toHaveLength(1);
    expect(urls.some((u) => /\/(success|login|admin|student)/.test(u))).toBe(false);
    expect(sitePage.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { slug: { not: 'home' }, isVisible: true, isPublished: true } }));
  });

  it('still lists the public pages when the database cannot be reached', async () => {
    sitePage.findMany.mockRejectedValue(new Error('down'));
    const { default: sitemap } = await import('@/app/sitemap');
    expect((await sitemap()).length).toBe(PUBLIC_PAGES.length);
  });

  it('keeps search engines out of the signed-in areas on live, and out of staging altogether', async () => {
    const { default: robots } = await import('@/app/robots');
    vi.stubEnv('CONTENT_ROLE', 'live');
    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/teacher', '/student', '/parent', '/dashboard', '/api/'] },
      sitemap: 'https://www.sindhusmathswizclasses.com/sitemap.xml',
      host: 'https://www.sindhusmathswizclasses.com',
    });
    vi.stubEnv('CONTENT_ROLE', 'staging');
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  });

  it('lets Cloudflare Web Analytics load and report under the security policy', async () => {
    const { default: config } = await import('../../next.config');
    const headers = await config.headers!();
    const csp = headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')!.value;
    expect(csp).toMatch(/script-src [^;]*https:\/\/static\.cloudflareinsights\.com/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/cloudflareinsights\.com/);
  });
});
