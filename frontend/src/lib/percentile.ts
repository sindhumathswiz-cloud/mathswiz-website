/**
 * Percentiles for a test result.
 *
 * 1. Among Mathswiz students: NTA's own method. Percentile = 100 x (students scoring the same or less) / (students
 *    who took it). Real, from real attempts; shown only once enough students have taken the test to mean something.
 * 2. An all-India ESTIMATE from a marks-to-percentile table an admin entered from a published source
 *    (PercentileTable). NTA publishes no such table, so this is always labelled an estimate with its source named.
 */

/** Fewer takers than this and a percentile says little; the result shows the rank alone. */
export const MIN_TAKERS_FOR_PERCENTILE = 5;

export function ntaPercentile(atOrBelow: number, takers: number): number | null {
  if (takers < MIN_TAKERS_FOR_PERCENTILE || atOrBelow < 0 || atOrBelow > takers) return null;
  return Math.round((100 * atOrBelow / takers) * 100) / 100;
}

export interface CurvePoint { marks: number; percentile: number }

/** Reads and checks a table's points: numbers only, sorted by marks, percentiles 0-100. Bad points are dropped. */
export function parseCurve(points: unknown): CurvePoint[] {
  if (!Array.isArray(points)) return [];
  return points
    .map((p) => ({ marks: Number((p as CurvePoint)?.marks), percentile: Number((p as CurvePoint)?.percentile) }))
    .filter((p) => Number.isFinite(p.marks) && Number.isFinite(p.percentile) && p.percentile >= 0 && p.percentile <= 100)
    .sort((a, b) => a.marks - b.marks);
}

/**
 * The percentile a table gives for some marks, interpolating between its points. Below the lowest point the lowest
 * point's percentile is the best that can be said, and the same above the highest; null for an empty table.
 */
export function percentileFromCurve(curve: CurvePoint[], marks: number): number | null {
  if (curve.length === 0 || !Number.isFinite(marks)) return null;
  if (marks <= curve[0].marks) return curve[0].percentile;
  const last = curve[curve.length - 1];
  if (marks >= last.marks) return last.percentile;
  for (let i = 1; i < curve.length; i++) {
    const lo = curve[i - 1];
    const hi = curve[i];
    if (marks <= hi.marks) {
      const share = hi.marks === lo.marks ? 1 : (marks - lo.marks) / (hi.marks - lo.marks);
      return Math.round((lo.percentile + share * (hi.percentile - lo.percentile)) * 100) / 100;
    }
  }
  return last.percentile;
}

/**
 * The all-India estimate for a test score: the student's share of this test's marks, carried onto the table's full
 * paper ("the same share of marks in the full paper"), then read off the table.
 */
export function estimateFromTable(score: number, testTotal: number, table: { maxMarks: number; points: unknown }): { equivalentMarks: number; percentile: number } | null {
  if (!(testTotal > 0) || !(table.maxMarks > 0)) return null;
  const share = Math.max(0, score) / testTotal;
  const equivalentMarks = Math.round(Math.min(1, share) * table.maxMarks);
  const percentile = percentileFromCurve(parseCurve(table.points), equivalentMarks);
  return percentile == null ? null : { equivalentMarks, percentile };
}
