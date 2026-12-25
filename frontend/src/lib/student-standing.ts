import { masteryBand } from '@/lib/mastery-view';

type Topic = { topic: string; masteryScore: number };

export type Standing = {
  topicsCount: number;
  secureCount: number;
  /** Up to three topics below secure, weakest first. */
  needsWork: Topic[];
  /** Up to three secure topics, strongest first. */
  goingWell: Topic[];
  week: { answered: number; correct: number };
  /** Same order as the test report's recommended action: due mistakes first, then the weakest topic. */
  next: { kind: 'mistakes'; count: number } | { kind: 'topic'; topic: string } | { kind: 'start' };
};

/** The student dashboard's "Where you stand" card, from mastery rows, this week's mastery events and due mistakes. */
export function buildStanding(topics: Topic[], weekEvents: { isCorrect: boolean }[], dueMistakes: number): Standing {
  const weakestFirst = [...topics].sort((a, b) => a.masteryScore - b.masteryScore || a.topic.localeCompare(b.topic));
  const secure = weakestFirst.filter((t) => masteryBand(t.masteryScore) === 'secure');
  const needsWork = weakestFirst.filter((t) => masteryBand(t.masteryScore) !== 'secure').slice(0, 3);
  return {
    topicsCount: topics.length,
    secureCount: secure.length,
    needsWork,
    goingWell: secure.reverse().slice(0, 3),
    week: { answered: weekEvents.length, correct: weekEvents.filter((e) => e.isCorrect).length },
    next: dueMistakes > 0 ? { kind: 'mistakes', count: dueMistakes }
      : needsWork[0] ? { kind: 'topic', topic: needsWork[0].topic }
      : { kind: 'start' },
  };
}
