'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { mergeText, type PageKey, type PageText } from '@/lib/site-text';

/** Hands a page's edited text from its server layout to a client page (sign in, register, free preview). */
const SiteTextContext = createContext<Record<string, string> | null>(null);

export function SiteTextProvider({ text, children }: { text: Record<string, string>; children: ReactNode }) {
  return <SiteTextContext.Provider value={text}>{children}</SiteTextContext.Provider>;
}

export function useSiteText<P extends PageKey>(page: P): PageText<P> {
  const text = useContext(SiteTextContext);
  // Outside a provider (tests, a page rendered alone) the page shows its built-in wording.
  return (text ?? mergeText(page, null)) as PageText<P>;
}
