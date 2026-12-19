import type { ReactNode } from 'react';
import { pageMetadata } from '@/lib/site-meta';

// The page itself is a client component, so its title and description are set here.
export const metadata = pageMetadata('/free-preview');

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
