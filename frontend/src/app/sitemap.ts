import type { MetadataRoute } from 'next';
import prisma from '@/lib/prisma';
import { PUBLIC_PAGES, siteUrl } from '@/lib/site-meta';

// Pages made in the website editor come and go, so the list is built when asked for.
export const dynamic = 'force-dynamic';

/** /sitemap.xml: the public pages for search engines, and any published page made in the website editor. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = PUBLIC_PAGES.map((p) => ({
    url: `${base}${p.path === '/' ? '' : p.path}`,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));

  const custom = await prisma.sitePage.findMany({
    where: { slug: { not: 'home' }, isVisible: true, isPublished: true },
    select: { slug: true, updatedAt: true },
  }).catch(() => []);
  const known = new Set(PUBLIC_PAGES.map((p) => p.path));
  for (const page of custom) {
    if (known.has(`/${page.slug}`)) continue;
    pages.push({ url: `${base}/${page.slug}`, lastModified: page.updatedAt, changeFrequency: 'monthly', priority: 0.5 });
  }
  return pages;
}
