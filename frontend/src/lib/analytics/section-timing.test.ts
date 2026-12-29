import { describe, expect, it } from "vitest";
import { buildSectionTiming } from "./section-timing";

const sections = [
  { id: "s1", title: "Section A", questionIds: ["q1", "q2"] },
  { id: "s2", title: "Section B", questionIds: ["q3"] },
];

describe("buildSectionTiming", () => {
  it("sums the student's, topper's and cohort-average time per section", () => {
    const responses = [
      // student "me"
      { attemptId: "me", questionId: "q1", timeSpent: 30 },
      { attemptId: "me", questionId: "q2", timeSpent: 30 },
      { attemptId: "me", questionId: "q3", timeSpent: 90 },
      // topper
      { attemptId: "top", questionId: "q1", timeSpent: 20 },
      { attemptId: "top", questionId: "q2", timeSpent: 20 },
      { attemptId: "top", questionId: "q3", timeSpent: 40 },
    ];
    const timing = buildSectionTiming(sections, responses, "me", "top", ["me", "top"]);
    expect(timing[0]).toEqual({ sectionId: "s1", title: "Section A", studentSeconds: 60, topperSeconds: 40, avgSeconds: 50 });
    expect(timing[1]).toEqual({ sectionId: "s2", title: "Section B", studentSeconds: 90, topperSeconds: 40, avgSeconds: 65 });
  });

  it("returns null topper/avg when there is no cohort", () => {
    const timing = buildSectionTiming(sections, [{ attemptId: "me", questionId: "q1", timeSpent: 10 }], "me", null, []);
    expect(timing[0]).toMatchObject({ studentSeconds: 10, topperSeconds: null, avgSeconds: null });
  });
});
