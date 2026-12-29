// Gap 6: admin engagement + revenue over time. The admin dashboard shows only
// point-in-time totals and active-now; these turn activity into daily-active
// students, DAU/WAU/MAU rollups, and a monthly revenue series. "Active" = a
// student who started an attempt that day (the signal the app actually records
// per event; User.lastActiveAt only keeps the latest instant).
export type DatedUser = { at: Date | string; userId: string };
export type DailyActive = { date: string; label: string; count: number };

const DAY_MS = 24 * 60 * 60 * 1000;

export function bucketDailyActive(events: DatedUser[], days: number, now = new Date()): DailyActive[] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: d, users: new Set<string>() };
  });

  for (const e of events) {
    const day = new Date(e.at);
    day.setHours(0, 0, 0, 0);
    const offset = Math.round((day.getTime() - start.getTime()) / DAY_MS);
    if (offset >= 0 && offset < days) buckets[offset].users.add(e.userId);
  }

  return buckets.map((b) => ({
    date: b.date.toISOString().slice(0, 10),
    label: b.date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
    count: b.users.size,
  }));
}

export function rollupActive(events: DatedUser[], now = new Date()) {
  const within = (days: number) => {
    const cut = new Date(now.getTime() - days * DAY_MS);
    return new Set(events.filter((e) => new Date(e.at) >= cut).map((e) => e.userId)).size;
  };
  return { dau: within(1), wau: within(7), mau: within(30) };
}

export type DatedAmount = { at: Date | string; amount: number };
export type MonthlyRevenue = { month: string; label: string; total: number };

export function bucketMonthlyRevenue(payments: DatedAmount[], months: number, now = new Date()): MonthlyRevenue[] {
  const buckets = Array.from({ length: months }, (_, i) => ({
    d: new Date(now.getFullYear(), now.getMonth() - (months - 1) + i, 1),
    total: 0,
  }));
  const first = buckets[0].d;
  const monthIndex = (d: Date) => (d.getFullYear() - first.getFullYear()) * 12 + (d.getMonth() - first.getMonth());

  for (const p of payments) {
    const idx = monthIndex(new Date(p.at));
    if (idx >= 0 && idx < months) buckets[idx].total += p.amount || 0;
  }

  return buckets.map((b) => ({
    month: `${b.d.getFullYear()}-${String(b.d.getMonth() + 1).padStart(2, "0")}`,
    label: b.d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
    total: Math.round(b.total),
  }));
}
