import type { Metadata, MetadataRoute } from 'next';
import { DEFAULT_CONTACT, siteContact } from '@/lib/site-contact';

/**
 * What search engines and link previews (WhatsApp, Facebook, X) see: the site's address, name, and a title and
 * description for each public page. app/layout.tsx, the pages, app/sitemap.ts and app/robots.ts all read it here.
 */

/** The live site's one address (see lib/canonical-host). CANONICAL_HOST overrides it, e.g. for a new domain. */
export function siteUrl(): string {
  const host = process.env.CANONICAL_HOST?.trim().toLowerCase();
  return host ? `https://${host}` : 'https://www.sindhusmathswizclasses.com';
}

export const SITE_NAME = "Sindhu's Mathswiz Classes";
export const SITE_DESCRIPTION =
  'Class 11 and 12 maths with Sindhu Nair, in Secunderabad and online: small batches for the CBSE boards, JEE Main and Advanced, NDA and CUET, with past papers, practice, tests and progress in one app.';

interface PublicPage {
  path: string;
  title: string;
  description: string;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']>;
  priority: number;
}

/** The public pages worth finding in a search, most important first. */
export const PUBLIC_PAGES: PublicPage[] = [
  { path: '/', title: 'Class 11 & 12 Maths for CBSE, JEE, NDA and CUET', description: SITE_DESCRIPTION, changeFrequency: 'weekly', priority: 1 },
  { path: '/register', title: 'Join a batch', description: "Create your Mathswiz account with your mobile number, then join Sindhu's Class 11 or 12 maths batch with the code she gives you.", changeFrequency: 'monthly', priority: 0.9 },
  { path: '/pricing', title: 'Fees and plans', description: 'Class 11 and Class 12 maths plans: learning paths, chapter practice, timed tests and reports. Fees are paid by UPI.', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/free-preview', title: 'Free preview', description: 'Try a chapter of the Mathswiz app free: practice questions, flashcards and a chapter mock test, before you join.', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/exams', title: 'Exams we prepare for', description: 'Maths preparation for the CBSE Class 11 and 12 boards, JEE Main and Advanced, NDA and CUET, set out by the exam you are sitting.', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/courses', title: 'Courses', description: 'Class 11 and 12 maths courses that pair clear teaching with assignments, timed practice and revision.', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/resources', title: 'Study resources', description: 'Guides for mock tests and previous-year papers, and how to study maths with a clear next step.', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/resources/pyq', title: 'How to use previous-year papers', description: 'How to attempt, mark and revisit a CBSE, JEE or NDA past paper so it improves more than one score.', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/resources/mock-tests', title: 'How to use mock tests', description: 'Practise stamina, pacing and calm decisions under the timer, then turn the test report into your revision plan.', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/learn', title: 'Learn', description: 'Concept lessons for Class 11 and 12 maths that make the idea click before the questions get hard.', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/practice', title: 'Practice', description: 'Chapter practice with a reason: questions chosen from your weak topics, with a notebook of your mistakes.', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/test', title: 'Tests', description: 'Timed chapter tests and full mock tests, marked the moment you finish, so you know your pace before exam day.', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/achieve', title: 'Progress', description: 'Topic mastery and test history that tell each student, and their parents, what to do next.', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/privacy', title: 'Privacy', description: 'How Mathswiz uses and protects student learning data.', changeFrequency: 'yearly', priority: 0.3 },
];

/** The title, description and link preview for one of PUBLIC_PAGES. */
export function pageMetadata(path: string): Metadata {
  const page = PUBLIC_PAGES.find((p) => p.path === path);
  if (!page) throw new Error(`No public page ${path} in lib/site-meta`);
  return {
    // The home page carries the site name in full; the others get it from the layout's title template.
    title: path === '/' ? { absolute: `${SITE_NAME}: ${page.title}` } : page.title,
    description: page.description,
    alternates: { canonical: path },
    openGraph: { title: path === '/' ? SITE_NAME : `${page.title} | ${SITE_NAME}`, description: page.description, url: path },
  };
}

/** A page that should not show in search results (still reachable by its link). */
export const NOT_IN_SEARCH: Metadata = { robots: { index: false, follow: true } };

/** schema.org details for Google's business panel: who teaches, where, how to reach her. */
export function organizationJsonLd(saved?: { phone?: string; email?: string; address?: string } | null) {
  const contact = siteContact(saved);
  const url = siteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: SITE_NAME,
    url,
    logo: `${url}/logo.png`,
    description: SITE_DESCRIPTION,
    ...(contact.callNumber ? { telephone: contact.callNumber } : {}),
    email: contact.email,
    address: contact.address === DEFAULT_CONTACT.address
      ? { '@type': 'PostalAddress', streetAddress: 'Greenwood Residency, Yapral', addressLocality: 'Secunderabad', addressRegion: 'Telangana', postalCode: '500087', addressCountry: 'IN' }
      : { '@type': 'PostalAddress', streetAddress: contact.address, addressCountry: 'IN' },
    founder: { '@type': 'Person', name: 'Sindhu Nair', jobTitle: 'Mathematics teacher' },
    knowsAbout: ['Class 11 mathematics', 'Class 12 mathematics', 'CBSE board exams', 'JEE Main', 'JEE Advanced', 'NDA', 'CUET'],
    areaServed: { '@type': 'Country', name: 'India' },
  };
}
