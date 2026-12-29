// Gap 4: teacher assignment completion funnel -- assigned -> started ->
// submitted (-> graded, for homework only; tests auto-grade). Pure counting;
// the route builds the student-id sets from TestAssignment / TestAttempt /
// TestResponse.
export type AssignmentFunnelInput = {
  assigned: string[]; // target student ids
  startedStudentIds: Set<string>; // have any attempt for the test
  submittedStudentIds: Set<string>; // have a finished attempt
  gradedStudentIds: Set<string>; // have a teacher-reviewed response (homework)
  kind: "TEST" | "HOMEWORK";
};

export type AssignmentFunnel = {
  assigned: number;
  started: number;
  submitted: number;
  graded: number | null;
  completionPercent: number;
};

export function buildAssignmentFunnel(input: AssignmentFunnelInput): AssignmentFunnel {
  const assigned = new Set(input.assigned);
  const inTarget = (set: Set<string>) => [...set].filter((id) => assigned.has(id)).length;
  const started = inTarget(input.startedStudentIds);
  const submitted = inTarget(input.submittedStudentIds);
  const graded = inTarget(input.gradedStudentIds);
  return {
    assigned: assigned.size,
    started,
    submitted,
    graded: input.kind === "HOMEWORK" ? graded : null,
    completionPercent: assigned.size ? Math.round((submitted / assigned.size) * 100) : 0,
  };
}
