import { describe, expect, it } from "vitest";
import { buildConversionFunnel } from "./conversion-funnel";

describe("buildConversionFunnel", () => {
  it("expresses each stage as a share of the top stage", () => {
    const funnel = buildConversionFunnel([
      { stage: "Leads", count: 200 },
      { stage: "Enrolled", count: 50 },
      { stage: "Paid", count: 40 },
    ]);
    expect(funnel.map((s) => s.percentOfTop)).toEqual([100, 25, 20]);
  });

  it("is safe when there are no leads", () => {
    expect(buildConversionFunnel([{ stage: "Leads", count: 0 }])[0].percentOfTop).toBe(0);
  });
});
