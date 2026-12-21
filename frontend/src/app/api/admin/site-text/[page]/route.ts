import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { contentRole } from '@/lib/content-role';
import { SITE_TEXT, cleanEdits, isPageKey, textSlug } from '@/lib/site-text';
import { signedInAdmin } from '../admin';

/** Save a page's text on this (staging) site. Live changes only through Publish to live. */
export async function PUT(req: Request, { params }: { params: Promise<{ page: string }> }) {
  if (!(await signedInAdmin())) return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  if (contentRole() !== 'staging') {
    return NextResponse.json({ error: 'This is the live site. Edit the text on the staging site, then publish it.' }, { status: 409 });
  }
  const { page } = await params;
  if (!isPageKey(page)) return NextResponse.json({ error: 'No such page.' }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.text !== 'object') return NextResponse.json({ error: 'Send the page text as { text: { field: value } }.' }, { status: 400 });

  const saved = cleanEdits(page, body.text);
  const slug = textSlug(page);
  const row = await prisma.sitePage.upsert({
    where: { slug },
    // Hidden, so the row never shows as a page of its own or in the sitemap.
    create: { slug, title: `Website text: ${SITE_TEXT[page].title}`, content: { text: saved }, isPublished: true, isVisible: false },
    update: { content: { text: saved } },
    select: { updatedAt: true },
  });
  return NextResponse.json({ saved, savedAt: row.updatedAt });
}
