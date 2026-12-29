import { describe, expect, it } from 'vitest';
import { assignToPages, combinePages } from './page-group';
import type { ExtractedPageQuestion } from './extract-book-page';

const q = (questionContent: string): ExtractedPageQuestion => ({
  question: { questionContent, type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: '', explanationType: 'NONE', tags: [], topic: '', method: '', printedNumber: '' },
  contentHash: questionContent,
  qaIssues: [],
});

const pages = [
  { id: 'p4', pageNumber: 4, text: '1. Find the derivative of $\\sin x \\cos x$ with respect to x.\n2. A ladder 5 m long leans against a wall. The foot of the ladder is pulled' },
  { id: 'p5', pageNumber: 5, text: 'away from the wall at 2 cm/s. How fast is its height decreasing?\n3. Evaluate the integral of $e^x \\sin x$.' },
];

describe('combinePages', () => {
  it('marks where each page begins', () => {
    expect(combinePages(pages)).toBe(`=== PAGE 4 ===\n${pages[0].text}\n\n=== PAGE 5 ===\n${pages[1].text}`);
  });
});

describe('assignToPages', () => {
  it('files each question under the page its text is on, and one that runs on under its first page, ending on the next', () => {
    const byPage = assignToPages([
      q('Find the derivative of $\\sin x \\cos x$ with respect to x.'),
      q('A ladder 5 m long leans against a wall. The foot of the ladder is pulled away from the wall at 2 cm/s. How fast is its height decreasing?'),
      q('Evaluate the integral of $e^x \\sin x$.'),
    ], pages);

    expect(byPage.get(4)!.map((g) => [g.extracted.question.questionContent.slice(0, 12), g.endPage])).toEqual([
      ['Find the der', 4],
      ['A ladder 5 m', 5],
    ]);
    expect(byPage.get(5)!.map((g) => [g.extracted.question.questionContent.slice(0, 12), g.endPage])).toEqual([['Evaluate the', 5]]);
  });

  it('lists every page, with none for a page that had no questions', () => {
    expect(assignToPages([], pages)).toEqual(new Map([[4, []], [5, []]]));
  });

  it('does not run a question on to a page that is not the next one', () => {
    const apart = [pages[0], { ...pages[1], pageNumber: 9 }];
    const byPage = assignToPages([q('A ladder 5 m long leans against a wall. The foot of the ladder is pulled away from the wall at 2 cm/s.')], apart);
    expect(byPage.get(4)![0].endPage).toBe(4);
  });
});
