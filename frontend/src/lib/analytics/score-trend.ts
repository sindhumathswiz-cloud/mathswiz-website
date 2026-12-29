// Gap 1: a student's score + accuracy across every finished attempt, oldest
// first, so the dashboard can draw one line over the whole term instead of the
// per-attempt view and mock-only trend that already exist.
export type TrendAttempt = {
  endTime?: Date | string | null;
  startTime: Date | string;
  totalScore: number;
  totalCorrect: number;
  totalIncorrect: number;
  testTitle?: string | null;
  totalMarks?: number | null;
};

export type TrendPoint = {
  date: string; // ISO
  label: string; // "dd Mon"
  test: string;
  scorePercent: number | null; // null when the test carries no max marks (e.g. practice)
  accuracyPercent: number | null; // null when nothing was attempted
};

export function buildScoreTrend(attempts: TrendAttempt[]): TrendPoint[] {
  return [...attempts]
    .sort(
      (a, b) =>
        new Date(a.endTime || a.startTime).getTime() -
        new Date(b.endTime || b.startTime).getTime(),
    )
    .map((a) => {
      const when = new Date(a.endTime || a.startTime);
      const marks = a.totalMarks ?? 0;
      const attempted = a.totalCorrect + a.totalIncorrect;
      return {
        date: when.toISOString(),
        label: when.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        test: a.testTitle || "Practice session",
        scorePercent:
          marks > 0 ? Math.round(Math.max(0, Math.min(100, (a.totalScore / marks) * 100))) : null,
        accuracyPercent: attempted > 0 ? Math.round((a.totalCorrect / attempted) * 100) : null,
      };
    });
}
