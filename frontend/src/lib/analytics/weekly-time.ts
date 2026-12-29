// Gap 3: weekly learning minutes over the last 6 weeks, using the same
// Sunday-aligned 6-week windows as lib/teacher-dashboard-metrics.buildWeeklyEngagement,
// so a parent trend can show time alongside the score trend consistently.
export type TimedResponse = { at: Date | string; seconds: number };

export function buildWeeklyLearningMinutes(items: TimedResponse[], now = new Date()) {
  const currentWeek = new Date(now);
  currentWeek.setHours(0, 0, 0, 0);
  currentWeek.setDate(currentWeek.getDate() - currentWeek.getDay());

  const weeks = Array.from({ length: 6 }, (_, index) => {
    const weekStart = new Date(currentWeek);
    weekStart.setDate(weekStart.getDate() - (5 - index) * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const seconds = items.reduce((sum, it) => {
      const when = new Date(it.at);
      return when >= weekStart && when < weekEnd ? sum + (it.seconds || 0) : sum;
    }, 0);
    return {
      week: weekStart.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      minutes: Math.round(seconds / 60),
    };
  });

  return weeks.some((w) => w.minutes > 0) ? weeks : [];
}
