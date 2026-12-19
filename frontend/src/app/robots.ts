import type { MetadataRoute } from 'next';
import { contentRole } from '@/lib/content-role';
import { siteUrl } from '@/lib/site-meta';

export const dynamic = 'force-dynamic';

/** Signed-in areas and the API are for people with accounts, not search results. */
// (The sign-in page is not listed: it is crawlable so search engines can read its "noindex".)
const PRIVATE_PATHS = ['/admin', '/teacher', '/student', '/parent', '/dashboard', '/api/'];

/** /robots.txt. The staging site asks search engines to stay out entirely; the live site lists its sitemap. */
export default function robots(): MetadataRoute.Robots {
  if (contentRole() === 'staging') return { rules: { userAgent: '*', disallow: '/' } };
  const base = siteUrl();
  return {
    rules: { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
