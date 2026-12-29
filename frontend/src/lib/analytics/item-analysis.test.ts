import { describe, expect, it } from "vitest";
import { buildItemAnalysis, type ItemResponse, type ItemAttempt } from "./item-analysis";

describe("buildItemAnalysis", () => {
  it("computes difficulty index and discrimination, dropping thin questions", () => {
    // 10 attempts, ranked by score. q1: every top scorer right, every bottom wrong.
    const attempts: ItemAttempt[] = Array.from({ length: 10 }, (_, i) => ({ attemptId: `a${i}`, score: 100 - i * 10 }));
    // 27% of 10 = 2 -> top group a0,a1 ; bottom group a8,a9
    const responses: ItemResponse[] = attempts.map((a, i) => ({ questionId: "q1", attemptId: a.attemptId, isCorrect: i < 5 }));
    const thin: ItemResponse[] = [{ questionId: "q2", attemptId: "a0", isCorrect: true }];

    const [stat] = buildItemAnalysis([...responses, ...thin], attempts, 10);
    expect(stat.questionId).toBe("q1");
    expect(stat.attempts).toBe(10);
    expect(stat.difficultyIndex).toBe(50); // 5 of 10 correct
    expect(stat.discrimination).toBe(1); // top 2 all right (a0,a1), bottom 2 all wrong (a8,a9)
    // q2 is below minAttempts -> excluded
    expect(buildItemAnalysis([...responses, ...thin], attempts, 10)).toHaveLength(1);
  });
});
