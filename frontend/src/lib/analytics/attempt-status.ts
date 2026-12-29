// A finished attempt is one of these. The current app only ever stores
// "SUBMITTED" or "AUTO_SUBMITTED"; "COMPLETED" survives on older rows, so every
// analytics query counts all three (matches the performance/teacher routes).
export const FINISHED_ATTEMPT_STATUSES = ["SUBMITTED", "AUTO_SUBMITTED", "COMPLETED"] as const;
