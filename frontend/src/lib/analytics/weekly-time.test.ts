import { describe, expect, it } from "vitest";
import { buildWeeklyLearningMinutes } from "./weekly-time";

describe("buildWeeklyLearningMinutes", () => {
  const now = new Date("2026-02-18T12:00:00Z"); // a Wednesday

  it("buckets seconds into minutes in the correct week", () => {
    const weeks = buildWeeklyLearningMinutes(
      [
        { at: "2026-02-17", seconds: 600 }, // this week -> 10 min
        { at: "2026-02-10", seconds: 300 }, // last week -> 5 min
      ],
      now,
    );
    expect(weeks).toHaveLength(6);
    expect(weeks[5].minutes).toBe(10);
    expect(weeks[4].minutes).toBe(5);
  });

  it("returns [] when there is no activity in the window", () => {
    expect(buildWeeklyLearningMinutes([{ at: "2025-01-01", seconds: 600 }], now)).toEqual([]);
  });
});
