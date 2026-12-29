import { describe, expect, it } from "vitest";
import { bucketDailyActive, rollupActive, bucketMonthlyRevenue } from "./engagement-trends";

const now = new Date("2026-02-18T12:00:00Z");

describe("bucketDailyActive", () => {
  it("counts distinct students per day and fills empty days", () => {
    const series = bucketDailyActive(
      [
        { at: "2026-02-18", userId: "u1" },
        { at: "2026-02-18", userId: "u1" }, // same student, same day -> counted once
        { at: "2026-02-18", userId: "u2" },
        { at: "2026-02-17", userId: "u1" },
      ],
      7,
      now,
    );
    expect(series).toHaveLength(7);
    expect(series[6]).toMatchObject({ count: 2 }); // today
    expect(series[5]).toMatchObject({ count: 1 }); // yesterday
    expect(series[0].count).toBe(0);
  });
});

describe("rollupActive", () => {
  it("rolls distinct active students into dau/wau/mau", () => {
    const events = [
      { at: "2026-02-18", userId: "u1" },
      { at: "2026-02-14", userId: "u2" },
      { at: "2026-01-25", userId: "u3" },
    ];
    expect(rollupActive(events, now)).toEqual({ dau: 1, wau: 2, mau: 3 });
  });
});

describe("bucketMonthlyRevenue", () => {
  it("sums paid amounts into calendar months", () => {
    const series = bucketMonthlyRevenue(
      [
        { at: "2026-02-01", amount: 5000 },
        { at: "2026-02-20", amount: 3000 },
        { at: "2026-01-10", amount: 1000 },
      ],
      3,
      now,
    );
    expect(series).toHaveLength(3);
    expect(series[2]).toMatchObject({ total: 8000 }); // Feb
    expect(series[1]).toMatchObject({ total: 1000 }); // Jan
  });
});
