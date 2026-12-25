import { describe, expect, it } from 'vitest';
import { buildStanding } from './student-standing';

const topics = [
  { topic: 'Limits', masteryScore: 82 },
  { topic: 'Matrices', masteryScore: 35 },
  { topic: 'Vectors', masteryScore: 91 },
  { topic: 'Probability', masteryScore: 55 },
];

describe('buildStanding', () => {
  it('splits topics into needs work (weakest first) and going well (strongest first)', () => {
    const s = buildStanding(topics, [], 0);
    expect(s.needsWork.map((t) => t.topic)).toEqual(['Matrices', 'Probability']);
    expect(s.goingWell.map((t) => t.topic)).toEqual(['Vectors', 'Limits']);
    expect([s.topicsCount, s.secureCount]).toEqual([4, 2]);
  });

  it('counts this week and picks the next step: due mistakes, then the weakest topic, then start', () => {
    const s = buildStanding(topics, [{ isCorrect: true }, { isCorrect: false }, { isCorrect: true }], 3);
    expect(s.week).toEqual({ answered: 3, correct: 2 });
    expect(s.next).toEqual({ kind: 'mistakes', count: 3 });
    expect(buildStanding(topics, [], 0).next).toEqual({ kind: 'topic', topic: 'Matrices' });
    expect(buildStanding([{ topic: 'Sets', masteryScore: 90 }], [], 0).next).toEqual({ kind: 'start' });
    expect(buildStanding([], [], 0)).toMatchObject({ topicsCount: 0, needsWork: [], goingWell: [], next: { kind: 'start' } });
  });
});
