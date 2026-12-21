import prisma from '@/lib/prisma';
import { mergeText, textSlug, type PageKey, type PageText } from '@/lib/site-text';

/** A page's text as the website editor last saved it on this server's database, falling back to the defaults. */
export async function pageText<P extends PageKey>(page: P): Promise<PageText<P>> {
  const row = await prisma.sitePage.findUnique({ where: { slug: textSlug(page) }, select: { content: true } }).catch((error) => {
    // The page must still show if the database is briefly unreachable: it falls back to the built-in wording.
    console.error(`Site text for ${page} unavailable:`, error instanceof Error ? error.message : error);
    return null;
  });
  return mergeText(page, row?.content);
}
