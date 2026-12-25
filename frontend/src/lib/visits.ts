/**
 * The public site's visitor counts (see app/api/visits and app/admin/visitors). Kept free of server-only imports:
 * the tracker in the browser uses isTrackedPath too.
 */

/** Only the public pages are counted, not the signed-in app (the same split the footer uses). */
export function isTrackedPath(path: string): boolean {
  return path.startsWith('/') && !/^\/(admin|teacher|student|parent|api)(\/|$)/.test(path);
}

export function deviceFrom(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(userAgent)) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

/** Crawlers, link previews and scripts: not visitors. */
export function isBot(userAgent: string): boolean {
  return !userAgent || /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|curl|wget|python|node-fetch|axios|okhttp/i.test(userAgent);
}

/** The website a visitor came from, without "www.", or null for a direct visit or a link inside this site. */
export function referrerHost(referrer: string, ownHost: string): string | null {
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '');
    return host && host !== ownHost.toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '') ? host.slice(0, 120) : null;
  } catch {
    return null;
  }
}

/** Today's date in India (YYYY-MM-DD): the day a visitor is counted in. */
export const indiaDay = (at: Date = new Date()) => at.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** One row per day of the range, oldest first, with days nobody visited as zeros. */
export function fillDays(rows: { day: string; views: number; visitors: number }[], days: number, today: Date = new Date()) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: days }, (_, i) => {
    const day = indiaDay(new Date(today.getTime() - (days - 1 - i) * 86_400_000));
    return { day, views: byDay.get(day)?.views ?? 0, visitors: byDay.get(day)?.visitors ?? 0 };
  });
}
