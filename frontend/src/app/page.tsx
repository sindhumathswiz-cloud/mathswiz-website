import React from 'react';
import prisma from '@/lib/prisma';
import HomePageClient, { type HomeFacts } from '@/components/home/HomePageClient';
import { organizationJsonLd, pageMetadata } from '@/lib/site-meta';
import { siteContact } from '@/lib/site-contact';
import { pageText } from '@/lib/site-text-server';

export const metadata = pageMetadata('/');

// Counts and batches change as content is published and batches open, so the page is built for each visit.
export const dynamic = 'force-dynamic';

/**
 * A batch name carries its academic year ("XI Panache 26-27", "XII Excellence ( 2026-27 )"). It is open when that
 * year is the current one or later; a name without a year counts as open. The academic year starts in April.
 */
function academicYear(name: string): { start: number; label: string } | null {
  const match = name.match(/(20)?(\d{2})\s*[-–]\s*(20)?(\d{2})/);
  if (!match) return null;
  const start = 2000 + Number(match[2]);
  return { start, label: `${start}–${String(start + 1).slice(2)}` };
}

function classFromName(name: string): string | null {
  if (/^\s*XII\b/i.test(name)) return 'Class 12';
  if (/^\s*XI\b/i.test(name)) return 'Class 11';
  return null;
}

async function loadHomeFacts(): Promise<HomeFacts | undefined> {
  try {
    const now = new Date();
    const currentStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const [approvedQuestions, publishedBooks, batches] = await Promise.all([
      prisma.question.count({ where: { status: 'APPROVED' } }),
      prisma.book.count({ where: { isActive: true, smartbookPublishedAt: { not: null } } }),
      prisma.batch.findMany({ select: { name: true, class: true }, orderBy: { name: 'asc' } }),
    ]);
    const openBatches = batches
      .filter((b) => !/^\s*e2e\b/i.test(b.name))
      .map((b) => ({ batch: b, year: academicYear(b.name) }))
      .filter(({ year }) => !year || year.start >= currentStart)
      .map(({ batch, year }) => ({
        // "XII Excellence ( 2026-27 )" reads as "XII Excellence" on the card, with the year shown beside it.
        name: batch.name.replace(/\(?\s*(20)?\d{2}\s*[-–]\s*(20)?\d{2}\s*\)?/, '').trim(),
        classLabel: batch.class || classFromName(batch.name),
        year: year?.label ?? null,
      }));
    return { approvedQuestions, publishedBooks, openBatches };
  } catch (error) {
    // The homepage must still show if the database is briefly unreachable; the counts and batches are left out.
    console.error('Homepage facts unavailable:', error instanceof Error ? error.message : error);
    return undefined;
  }
}

export default async function Home() {
  const [homePage, facts, text, footer] = await Promise.all([
    prisma.sitePage.findUnique({ where: { slug: 'home' } }).catch(() => null),
    loadHomeFacts(),
    pageText('home'),
    pageText('footer'),
  ]);

  // Text set in the admin's website editor overrides the homepage's own defaults. Testimonials appear only when
  // real ones have been added there.
  const dbContent = homePage?.content as any || {};
  const globalSettings = (homePage as any)?.globalSettings || {};

  // Who teaches, where and how to reach her, for Google's business panel: the contact details the footer shows.
  const jsonLd = organizationJsonLd(footer);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <HomePageClient content={dbContent} globalSettings={globalSettings} facts={facts} text={text} contact={siteContact(footer)} />
    </>
  );
}
