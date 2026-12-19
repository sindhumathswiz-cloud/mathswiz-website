import type { ReactNode } from 'react';
import { NOT_IN_SEARCH } from '@/lib/site-meta';

// The sign-in page is useful only to people who already have an account: titled, but kept out of search results.
export const metadata = { title: 'Sign in', ...NOT_IN_SEARCH };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
