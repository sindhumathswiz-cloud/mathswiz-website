import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { Eye } from 'lucide-react';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { fillDays, indiaDay } from '@/lib/visits';

export const dynamic = 'force-dynamic';

const RANGES = [7, 30, 90] as const;
const CARD = 'rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6';
const regionName = new Intl.DisplayNames(['en'], { type: 'region' });
const dayLabel = (day: string) => new Date(`${day}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

function Ranked({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
    return (
        <section className={CARD} aria-label={title}>
            <h2 className="font-display text-lg font-semibold text-foreground">{title}</h2>
            {rows.length === 0 ? <p className="mt-3 text-sm text-muted-ink">None yet.</p> : (
                <ol className="mt-3 divide-y divide-border-subtle">
                    {rows.map((r) => (
                        <li key={r.label} className="flex items-baseline justify-between gap-4 py-2">
                            <span className="min-w-0 break-words text-foreground">{r.label}</span>
                            <span className="shrink-0 text-sm font-bold text-foreground tabular-nums">{r.count.toLocaleString('en-IN')}</span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}

// Visits to the public pages, counted by /api/visits. Views per page, source, country and device, and visitors a day.
export default async function VisitorsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.role !== 'ADMIN') redirect('/login');

    const asked = Number((await searchParams).days);
    const days = RANGES.find((r) => r === asked) ?? 30;
    const firstDay = fillDays([], days)[0].day;
    const since = new Date(`${firstDay}T00:00:00+05:30`);
    const where = { createdAt: { gte: since } };
    const count = { _count: { id: true } } as const;
    const byCount = { orderBy: { _count: { id: 'desc' } }, take: 8 } as const;

    const [dailyRows, pages, referrers, countries, devices] = await Promise.all([
        prisma.$queryRaw<{ day: string; views: number; visitors: number }[]>`
            SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
                   COUNT(*)::int AS views, COUNT(DISTINCT "visitorHash")::int AS visitors
            FROM "PageVisit" WHERE "createdAt" >= ${since} GROUP BY 1`,
        prisma.pageVisit.groupBy({ by: ['path'], where, ...count, ...byCount }),
        prisma.pageVisit.groupBy({ by: ['referrer'], where: { ...where, entry: true }, ...count, ...byCount }),
        prisma.pageVisit.groupBy({ by: ['country'], where, ...count, ...byCount }),
        prisma.pageVisit.groupBy({ by: ['device'], where, ...count, ...byCount }),
    ]);

    const daily = fillDays(dailyRows, days);
    const visitors = daily.reduce((s, d) => s + d.visitors, 0);
    const views = daily.reduce((s, d) => s + d.views, 0);
    const busiest = daily.reduce((a, b) => (b.visitors > a.visitors ? b : a), daily[0]);
    const max = Math.max(1, ...daily.map((d) => d.visitors));
    const today = indiaDay();

    return (
        <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
            <div className="mx-auto max-w-5xl space-y-6">
                <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div className="flex items-start gap-3">
                        <Eye className="mt-1 h-8 w-8 shrink-0 text-brand" aria-hidden />
                        <div>
                            <h1 className="font-display text-3xl font-semibold text-foreground">Website visitors</h1>
                            <p className="mt-1 max-w-2xl text-muted-ink">
                                Visits to the public pages. A visitor is counted once a day, so someone who comes back on two days counts twice.
                                Your own visits while signed in as an admin or teacher, and search-engine robots, are not counted.
                            </p>
                        </div>
                    </div>
                    <nav aria-label="Date range" className="flex shrink-0 gap-2">
                        {RANGES.map((r) => (
                            <Link key={r} href={`/admin/visitors?days=${r}`} aria-current={r === days ? 'page' : undefined}
                                className={r === days ? 'app-primary' : 'app-secondary'}>{r} days</Link>
                        ))}
                    </nav>
                </header>

                <dl className="grid gap-4 sm:grid-cols-3">
                    {[
                        ['Visitors', visitors.toLocaleString('en-IN')],
                        ['Page views', views.toLocaleString('en-IN')],
                        ['Busiest day', visitors ? `${dayLabel(busiest.day)}, ${busiest.visitors}` : 'None yet'],
                    ].map(([label, value]) => (
                        <div key={label} className={CARD}>
                            <dt className="text-sm font-bold text-muted-ink">{label}</dt>
                            <dd className="mt-1 font-display text-3xl font-semibold text-foreground tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>

                <section className={CARD} aria-labelledby="daily-heading">
                    <h2 id="daily-heading" className="font-display text-lg font-semibold text-foreground">Visitors a day, last {days} days</h2>
                    <div className="mt-4 flex gap-3">
                        <div className="flex h-44 flex-col justify-between text-right text-xs text-muted-ink tabular-nums" aria-hidden>
                            <span>{max}</span><span>0</span>
                        </div>
                        <div className="min-w-0 flex-1">
                            <ol className="flex h-44 items-end gap-[2px] border-b border-border-subtle" aria-label={`Visitors each day, ${dayLabel(daily[0].day)} to ${dayLabel(today)}`}>
                                {daily.map((d) => (
                                    <li key={d.day} className="group relative flex h-full flex-1 items-end">
                                        <span className="sr-only">{dayLabel(d.day)}: {d.visitors} visitors, {d.views} page views</span>
                                        {d.visitors > 0 && <span className="w-full rounded-t-[4px] bg-brand" style={{ height: `${(d.visitors / max) * 100}%` }} aria-hidden />}
                                        <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-border-subtle bg-surface px-2 py-1 text-xs text-foreground shadow-[var(--shadow-card)] group-hover:block" aria-hidden>
                                            <b>{dayLabel(d.day)}</b>: {d.visitors} visitors, {d.views} views
                                        </span>
                                    </li>
                                ))}
                            </ol>
                            <div className="mt-1 flex justify-between text-xs text-muted-ink" aria-hidden>
                                <span>{dayLabel(daily[0].day)}</span><span>Today</span>
                            </div>
                        </div>
                    </div>
                    <details className="mt-4">
                        <summary className="cursor-pointer text-sm font-bold text-brand">Show as a table</summary>
                        <table className="mt-2 w-full text-sm tabular-nums">
                            <thead><tr className="text-left text-muted-ink"><th className="py-1 font-bold">Day</th><th className="py-1 text-right font-bold">Visitors</th><th className="py-1 text-right font-bold">Page views</th></tr></thead>
                            <tbody className="divide-y divide-border-subtle text-foreground">
                                {[...daily].reverse().map((d) => (
                                    <tr key={d.day}><td className="py-1">{dayLabel(d.day)}</td><td className="py-1 text-right">{d.visitors}</td><td className="py-1 text-right">{d.views}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                </section>

                <div className="grid gap-4 md:grid-cols-2">
                    <Ranked title="Pages viewed" rows={pages.map((p) => ({ label: p.path === '/' ? 'Home' : p.path, count: p._count.id }))} />
                    <Ranked title="Where visitors came from" rows={referrers.map((r) => ({ label: r.referrer ?? 'Typed the address, or an app link', count: r._count.id }))} />
                    <Ranked title="Countries" rows={countries.map((c) => ({ label: c.country ? regionName.of(c.country) ?? c.country : 'Unknown', count: c._count.id }))} />
                    <Ranked title="Devices" rows={devices.map((d) => ({ label: d.device[0].toUpperCase() + d.device.slice(1), count: d._count.id }))} />
                </div>
                <p className="text-sm text-muted-ink">Lists count page views; where visitors came from counts the first page of each visit. Counts stay on the site they were recorded on: staging and live each have their own.</p>
            </div>
        </main>
    );
}
