import React from 'react';
import prisma from '@/lib/prisma';
import HomePageClient from '@/components/home/HomePageClient';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { SITE_DESCRIPTION } from '@/lib/site-meta';

/** A page made in the admin's website editor: its title from the editor, its description from its hero text. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug === 'home') return {};
  const page = await prisma.sitePage.findUnique({ where: { slug }, select: { title: true, content: true, isVisible: true } }).catch(() => null);
  if (!page || !page.isVisible) return {};
  const subtitle = (page.content as { hero?: { subtitle?: unknown } } | null)?.hero?.subtitle;
  const description = typeof subtitle === 'string' && subtitle.trim() ? subtitle.trim() : SITE_DESCRIPTION;
  return { title: page.title, description, alternates: { canonical: `/${slug}` }, openGraph: { title: page.title, description, url: `/${slug}` } };
}

export default async function DynamicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Root handled by app/page.tsx, but just in case
  if (slug === 'home') return notFound();

  const page = await prisma.sitePage.findUnique({
    where: { slug }
  });

  if (!page || !page.isVisible) {
    return notFound();
  }

  // Currently we use HomePageClient for all pages as it's a flexible block renderer
  // If we want different layouts for different pages, we can branch here.
  return <HomePageClient content={page.content as any} />;
}

export async function generateStaticParams() {
  const pages = await prisma.sitePage.findMany({
    select: { slug: true }
  });

  return pages.map((page: any) => ({
    slug: page.slug,
  }));
}
