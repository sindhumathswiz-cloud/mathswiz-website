import { beforeEach, describe, expect, it, vi } from 'vitest';

const { structureQuestions } = vi.hoisted(() => ({ structureQuestions: vi.fn() }));
vi.mock('./structure-questions', () => ({ structureQuestions }));

import { readTestFromPaper, readTestPaper } from './paper-to-test';

const PAPER = [
  'MATHEMATICS — UNIT TEST',
  'Time allowed: 1 hour. Maximum marks: 20',
  '1. The value of $\\sin 30^\\circ$ is',
  '(a) $0$ (b) $\\frac{1}{2}$ (c) $1$ (d) $2$',
  '2. Find the derivative of $x^3$.',
].join('\n');

const SOLUTIONS = [
  '1. Ans: (b) Since $\\sin 30^\\circ = \\frac{1}{2}$.',
  '2. $\\frac{d}{dx}x^3 = 3x^2$.',
].join('\n');

describe('readTestPaper', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads a numbered paper with patterns and takes answers and solutions only from the solutions file', async () => {
    const read = await readTestPaper(PAPER, SOLUTIONS);
    expect(read.method).toBe('patterns');
    expect(structureQuestions).not.toHaveBeenCalled();
    expect(read.questions).toHaveLength(2);
    expect(read.questions[0]).toMatchObject({ printedNumber: '1', type: 'SINGLE_CHOICE', correctAnswer: 'B', options: ['$0$', '$\\frac{1}{2}$', '$1$', '$2$'] });
    expect(read.questions[0].explanation).toContain('\\sin 30^\\circ = \\frac{1}{2}');
    expect(read.questions[1]).toMatchObject({ printedNumber: '2', type: 'SUBJECTIVE', correctAnswer: '' });
    expect(read.questions[1].explanation).toContain('3x^2');
  });

  it('leaves the answers empty when no solutions file is given', async () => {
    const read = await readTestPaper(PAPER, null);
    expect(read.questions.map((q) => q.correctAnswer)).toEqual(['', '']);
  });

  it('sends a paper the patterns cannot read to the AI, and fills a missing answer from the solutions by number', async () => {
    structureQuestions.mockResolvedValue([
      { questionContent: 'Evaluate $\\int_0^1 x\\,dx$.', options: ['$0$', '$\\frac12$', '$1$', '$2$'], type: 'SINGLE_CHOICE', correctAnswer: '', explanation: '', printedNumber: 'Q1' },
    ]);
    const read = await readTestPaper('A paragraph of text with no numbered questions in it at all.', '1. Ans: (b) half');
    expect(read.method).toBe('ai');
    expect(read.questions[0]).toMatchObject({ correctAnswer: 'B', printedNumber: 'Q1' });
  });
});

describe('readTestFromPaper', () => {
  const good = { title: 'Unit test', className: 'Class 11', duration: 60, marksPerQuestion: 4, negativeMarks: 1, questions: [{ content: 'Q', options: ['a', 'b', 'c', 'd'], type: 'SINGLE_CHOICE', correctAnswer: 'B', explanation: '' }] };

  it('accepts a reviewed test', () => {
    expect(readTestFromPaper(good)).toEqual({ ok: true, value: good });
  });

  it.each([
    ['no title', { ...good, title: ' ' }],
    ['too short', { ...good, duration: 2 }],
    ['negative marks above the marks', { ...good, negativeMarks: 5 }],
    ['no questions', { ...good, questions: [] }],
    ['an empty question', { ...good, questions: [{ content: '' }] }],
    ['an answer that is not an option letter', { ...good, questions: [{ ...good.questions[0], correctAnswer: '42' }] }],
  ])('refuses %s', (_, body) => {
    expect(readTestFromPaper(body).ok).toBe(false);
  });

  it('replaces a question type it does not know', () => {
    const read = readTestFromPaper({ ...good, questions: [{ content: 'Q', options: [], type: 'DROP TABLE' }] });
    expect(read.ok && read.value.questions[0].type).toBe('SUBJECTIVE');
  });
});
