import { describe, expect, it } from "vitest";
import { buildScoreTrend } from "./score-trend";

describe("buildScoreTrend", () => {
  it("orders oldest-first and computes score/accuracy percentages", () => {
    const trend = buildScoreTrend([
      { startTime: "2026-02-01", totalScore: 80, totalCorrect: 8, totalIncorrect: 2, totalMarks: 100, testTitle: "Test B" },
      { startTime: "2026-01-01", totalScore: 40, totalCorrect: 4, totalIncorrect: 4, totalMarks: 100, testTitle: "Test A" },
    ]);
    expect(trend.map((t) => t.test)).toEqual(["Test A", "Test B"]);
    expect(trend[0]).toMatchObject({ scorePercent: 40, accuracyPercent: 50 });
    expect(trend[1]).toMatchObject({ scorePercent: 80, accuracyPercent: 80 });
  });

  it("returns null percentages for a practice attempt with no max marks and no answers", () => {
    const [point] = buildScoreTrend([
      { startTime: "2026-01-01", totalScore: 0, totalCorrect: 0, totalIncorrect: 0, totalMarks: 0 },
    ]);
    expect(point.scorePercent).toBeNull();
    expect(point.accuracyPercent).toBeNull();
    expect(point.test).toBe("Practice session");
  });
});
