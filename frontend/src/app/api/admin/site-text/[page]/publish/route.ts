import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import pg from 'pg';
import prisma from '@/lib/prisma';
import { recordAuditLog, requestAuditContext } from '@/lib/audit-log';
import { syncConnection } from '@/lib/content-sync/config';
import { SITE_TEXT, cleanEdits, isPageKey, textSlug } from '@/lib/site-text';
import { isTestAccount, signedInAdmin } from '../../admin';

/**
 * Publish to live: copy one page's saved text from this staging site to the live database. Live pages read their text
 * on every visit, so the change shows at once. Only the page's own hidden text row is written on live.
 */
export async function POST(req: Request, { params }: { params: Promise<{ page: string }> }) {
  const admin = await signedInAdmin();
  if (!admin) return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  const { page } = await params;
  if (!isPageKey(page)) return NextResponse.json({ error: 'No such page.' }, { status: 404 });

  if (await isTestAccount(admin.id)) {
    return NextResponse.json({ error: 'Test accounts cannot publish to live. Sign in with your own admin account.' }, { status: 403 });
  }

  const connection = syncConnection();
  if (!connection.ready) return NextResponse.json({ error: connection.reason }, { status: 409 });

  const slug = textSlug(page);
  const row = await prisma.sitePage.findUnique({ where: { slug }, select: { id: true, content: true } });
  const text = cleanEdits(page, (row?.content as { text?: unknown } | null)?.text);

  const client = new pg.Client({ connectionString: connection.liveUrl });
  try {
    await client.connect();
    await client.query(
      `insert into "SitePage" (id, slug, title, content, "isPublished", "isVisible", "updatedAt")
       values ($1, $2, $3, $4::jsonb, true, false, now())
       on conflict (slug) do update set content = excluded.content, title = excluded.title, "isVisible" = false, "updatedAt" = now()`,
      [row?.id ?? randomUUID(), slug, `Website text: ${SITE_TEXT[page].title}`, JSON.stringify({ text })],
    );
  } catch (error) {
    console.error(`Publishing ${slug} to live failed:`, error);
    return NextResponse.json({ error: 'The live site could not be updated. Nothing was changed there; try again.' }, { status: 502 });
  } finally {
    await client.end().catch(() => undefined);
  }

  await recordAuditLog({
    actorId: admin.id, actorRole: admin.role, action: 'SITE_TEXT_PUBLISHED', entityType: 'SitePage', entityId: slug,
    metadata: { page, editedFields: Object.keys(text) }, ...requestAuditContext(req),
  }).catch((error) => console.error('Audit log for site text publish failed:', error));

  return NextResponse.json({ live: text });
}
