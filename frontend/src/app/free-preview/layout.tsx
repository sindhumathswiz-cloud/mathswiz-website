import type { ReactNode } from 'react';
import { SiteTextProvider } from '@/components/site/SiteTextContext';
import { pageText } from '@/lib/site-text-server';
import { pageMetadata } from '@/lib/site-meta';

// The page itself is a client component, so its title and description are set here.
export const metadata = pageMetadata('/free-preview');

// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: ReactNode }) {
  return <SiteTextProvider text={await pageText('free-preview')}>{children}</SiteTextProvider>;
}
