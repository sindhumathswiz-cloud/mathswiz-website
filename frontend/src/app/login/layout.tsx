import type { ReactNode } from 'react';
import { SiteTextProvider } from '@/components/site/SiteTextContext';
import { pageText } from '@/lib/site-text-server';
import { NOT_IN_SEARCH } from '@/lib/site-meta';

// The sign-in page is useful only to people who already have an account: titled, but kept out of search results.
export const metadata = { title: 'Sign in', ...NOT_IN_SEARCH };

// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: ReactNode }) {
  return <SiteTextProvider text={await pageText('login')}>{children}</SiteTextProvider>;
}
