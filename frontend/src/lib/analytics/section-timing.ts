// Gap 2: per-section time, student vs the test's topper vs the cohort average
// (Sathee-style "you vs topper"). Pure aggregation; the route supplies the
// section->question map, the response times, and who the topper is.
export type SectionDef = { id: string; title: string; questionIds: string[] };
export type TimingResponse = { attemptId: string; questionId: string; timeSpent: number };

export type SectionTiming = {
  sectionId: string;
  title: string;
  studentSeconds: number;
  topperSeconds: number | null;
  avgSeconds: number | null;
};

export function buildSectionTiming(
  sections: SectionDef[],
  responses: TimingResponse[],
  studentAttemptId: string,
  topperAttemptId: string | null,
  cohortAttemptIds: string[],
): SectionTiming[] {
  const sectionOfQuestion = new Map<string, string>();
  for (const s of sections) for (const qid of s.questionIds) sectionOfQuestion.set(qid, s.id);

  // attemptId -> sectionId -> summed seconds
  const byAttempt = new Map<string, Map<string, number>>();
  for (const r of responses) {
    const sid = sectionOfQuestion.get(r.questionId);
    if (!sid) continue;
    const perSection = byAttempt.get(r.attemptId) ?? new Map<string, number>();
    perSection.set(sid, (perSection.get(sid) ?? 0) + (r.timeSpent || 0));
    byAttempt.set(r.attemptId, perSection);
  }

  // Average only over cohort attempts that actually touched the test.
  const cohort = cohortAttemptIds.filter((id) => byAttempt.has(id));

  return sections.map((s) => {
    const studentSeconds = byAttempt.get(studentAttemptId)?.get(s.id) ?? 0;
    const topperSeconds = topperAttemptId
      ? byAttempt.get(topperAttemptId)?.get(s.id) ?? null
      : null;
    const times = cohort.map((id) => byAttempt.get(id)?.get(s.id) ?? 0);
    const avgSeconds = times.length
      ? Math.round(times.reduce((a, b) => a + b, 0) / times.length)
      : null;
    return { sectionId: s.id, title: s.title, studentSeconds, topperSeconds, avgSeconds };
  });
}
