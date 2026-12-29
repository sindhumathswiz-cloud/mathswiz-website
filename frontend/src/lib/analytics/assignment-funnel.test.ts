import { describe, expect, it } from "vitest";
import { buildAssignmentFunnel } from "./assignment-funnel";

describe("buildAssignmentFunnel", () => {
  it("counts only target students at each stage and hides graded for tests", () => {
    const funnel = buildAssignmentFunnel({
      assigned: ["a", "b", "c", "d"],
      startedStudentIds: new Set(["a", "b", "c", "x"]), // x not in target -> ignored
      submittedStudentIds: new Set(["a", "b"]),
      gradedStudentIds: new Set(["a"]),
      kind: "TEST",
    });
    expect(funnel).toEqual({ assigned: 4, started: 3, submitted: 2, graded: null, completionPercent: 50 });
  });

  it("reports graded for homework", () => {
    const funnel = buildAssignmentFunnel({
      assigned: ["a", "b"],
      startedStudentIds: new Set(["a", "b"]),
      submittedStudentIds: new Set(["a", "b"]),
      gradedStudentIds: new Set(["a"]),
      kind: "HOMEWORK",
    });
    expect(funnel).toMatchObject({ submitted: 2, graded: 1, completionPercent: 100 });
  });
});
