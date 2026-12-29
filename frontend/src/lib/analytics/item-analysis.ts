// Gap 5: classic item analysis per question -- difficulty index (% who got it
// right) and discrimination (top scorers' success rate minus bottom scorers',
// using the standard upper/lower 27% groups). Turns the "common wrong answers"
// heatmap into "which questions are too easy/hard or don't separate strong from
// weak students" -- directly actionable for the question bank.
export type ItemResponse = { questionId: string; attemptId: string; isCorrect: boolean };
export type ItemAttempt = { attemptId: string; score: number };

export type ItemStat = {
  questionId: string;
  attempts: number;
  difficultyIndex: number; // 0..100, % correct (HIGH = easy)
  discrimination: number | null; // -1..1, null when the cohort is too small to split
};

const GROUP_FRACTION = 0.27;

export function buildItemAnalysis(
  responses: ItemResponse[],
  attempts: ItemAttempt[],
  minAttempts = 10,
): ItemStat[] {
  const ranked = [...attempts].sort((a, b) => b.score - a.score).map((a) => a.attemptId);
  const groupSize = Math.floor(ranked.length * GROUP_FRACTION);
  const topGroup = new Set(ranked.slice(0, groupSize));
  const bottomGroup = new Set(ranked.slice(ranked.length - groupSize));

  const byQuestion = new Map<string, ItemResponse[]>();
  for (const r of responses) {
    const list = byQuestion.get(r.questionId) ?? [];
    list.push(r);
    byQuestion.set(r.questionId, list);
  }

  const stats: ItemStat[] = [];
  for (const [questionId, rs] of byQuestion) {
    const n = rs.length;
    if (n < minAttempts) continue;
    const correct = rs.filter((r) => r.isCorrect).length;
    const difficultyIndex = Math.round((correct / n) * 100);

    let discrimination: number | null = null;
    if (groupSize > 0) {
      const top = rs.filter((r) => topGroup.has(r.attemptId));
      const bottom = rs.filter((r) => bottomGroup.has(r.attemptId));
      if (top.length && bottom.length) {
        const pTop = top.filter((r) => r.isCorrect).length / top.length;
        const pBottom = bottom.filter((r) => r.isCorrect).length / bottom.length;
        discrimination = Math.round((pTop - pBottom) * 100) / 100;
      }
    }
    stats.push({ questionId, attempts: n, difficultyIndex, discrimination });
  }

  // Hardest first -- those are the ones a teacher most wants to inspect.
  return stats.sort((a, b) => a.difficultyIndex - b.difficultyIndex);
}
