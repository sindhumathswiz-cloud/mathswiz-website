import { NextResponse } from 'next/server';
import pg from 'pg';
import prisma from '@/lib/prisma';
import { contentRole } from '@/lib/content-role';
import { syncConnection } from '@/lib/content-sync/config';
import { PAGE_KEYS, SITE_TEXT, cleanEdits, textSlug, type PageKey } from '@/lib/site-text';
import { signedInAdmin } from './admin';

export const dynamic = 'force-dynamic';

const editsOf = (content: unknown, page: PageKey) => cleanEdits(page, (content as { text?: unknown } | null)?.text);

/** The website editor's pages: each field with its built-in wording, the edits saved here, and the edits on live. */
export async function GET() {
  if (!(await signedInAdmin())) return NextResponse.json({ error: 'Admins only.' }, { status: 403 });

  const slugs = PAGE_KEYS.map(textSlug);
  const here = await prisma.sitePage.findMany({ where: { slug: { in: slugs } }, select: { slug: true, content: true, updatedAt: true } });

  // On staging, read what live shows so the editor can say which pages still need publishing.
  const connection = syncConnection();
  let live: Map<string, unknown> | null = null;
  let liveError: string | null = connection.ready ? null : connection.reason;
  if (connection.ready) {
    const client = new pg.Client({ connectionString: connection.liveUrl });
    try {
      await client.connect();
      const { rows } = await client.query<{ slug: string; content: unknown }>('select slug, content from "SitePage" where slug = any($1)', [slugs]);
      live = new Map(rows.map((r) => [r.slug, r.content]));
    } catch (error) {
      liveError = `The live database could not be read: ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  const pages = PAGE_KEYS.map((key) => {
    const def = SITE_TEXT[key];
    const row = here.find((r) => r.slug === textSlug(key));
    return {
      key, title: def.title, path: def.path, note: 'note' in def ? def.note : undefined,
      fields: Object.entries(def.fields as Record<string, { label: string; kind: string; value: string; hint?: string }>)
        .map(([name, f]) => ({ name, label: f.label, kind: f.kind, hint: f.hint, original: f.value })),
      saved: editsOf(row?.content, key),
      savedAt: row?.updatedAt ?? null,
      live: live ? editsOf(live.get(textSlug(key)) ?? null, key) : null,
    };
  });

  return NextResponse.json({ role: contentRole(), canPublish: connection.ready && !liveError, liveError, pages });
}
