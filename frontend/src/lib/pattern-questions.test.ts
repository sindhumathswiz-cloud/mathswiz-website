import { describe, expect, it } from 'vitest';
import { parsePrintedSolutions, splitNumberedQuestions, splitOptions, toCanonical } from './pattern-questions';

const PAPER = `General Instructions:
1. This question paper contains 3 questions. All questions are compulsory.
2. Use of calculator is not allowed.

SECTION A
This section comprises of 2 multiple choice questions of 1 mark each.
1. If $A=\\begin{bmatrix}1 & 2\\\\ 3 & 4\\end{bmatrix}$, then $|A|$ is
(a) $-2$ (b) $2$ (c) $10$ (d) $-10$
2. The derivative of $\\sin x$ is
(A) $\\cos x$
(B) $-\\cos x$
(C) $\\tan x$
(D) $\\sec x$
यदि $x = 2$ है, तो मान ज्ञात कीजिए।
SECTION B
3. Prove that $\\sqrt{2}$ is irrational.`;

describe('splitNumberedQuestions', () => {
  it('reads a paper: drops numbered instructions, section notes and Hindi lines, and splits out four options', () => {
    const qs = splitNumberedQuestions(PAPER)!;
    expect(qs.map((q) => q.printedNumber)).toEqual(['1', '2', '3']);
    expect(qs[0]).toEqual({ printedNumber: '1', content: 'If $A=\\begin{bmatrix}1 & 2\\\\ 3 & 4\\end{bmatrix}$, then $|A|$ is', options: ['$-2$', '$2$', '$10$', '$-10$'] });
    expect(qs[1].options).toEqual(['$\\cos x$', '$-\\cos x$', '$\\tan x$', '$\\sec x$']);
    expect(qs[1].content).toBe('The derivative of $\\sin x$ is');
    expect(qs[2]).toEqual({ printedNumber: '3', content: 'Prove that $\\sqrt{2}$ is irrational.', options: [] });
  });

  it('reads an NCERT exercise, keeping a line of working and a 3.1-style number inside the question it belongs to', () => {
    const qs = splitNumberedQuestions('EXERCISE 3.1\n1. Find $x$ if\n2 + x = 5 and see 3.1 above.\n2. Solve $x^2 = 4$.\n3. Simplify $(a+b)^2$.')!;
    expect(qs.map((q) => q.content)).toEqual(['Find $x$ if\n2 + x = 5 and see 3.1 above.', 'Solve $x^2 = 4$.', 'Simplify $(a+b)^2$.']);
  });

  it('gives up on a page of theory with a worked example, so the AI reads it instead', () => {
    const theory = `${'The set of real numbers is complete. '.repeat(15)}\n1. Note this.\n2. And this.`;
    expect(splitNumberedQuestions(theory)).toBeNull();
    expect(splitNumberedQuestions('1. Find the area.\nExample 3 Find the slope.\nSolution The slope is 2.\n2. Find x.')).toBeNull();
  });

  it('gives up on a single numbered line', () => {
    expect(splitNumberedQuestions('1. Only one question here.')).toBeNull();
  });

  it('does not let a "1." step inside a solution throw the earlier questions away', () => {
    const qs = splitNumberedQuestions('1. Find x.\n2. Find y using these steps:\n1. add 2\n3. Find z.')!;
    expect(qs.map((q) => q.printedNumber)).toEqual(['1', '2', '3']);
    expect(qs[1].content).toBe('Find y using these steps:\n1. add 2');
  });
});

describe('splitOptions', () => {
  it('ignores an "(a)" that is part of the maths, like f(a)', () => {
    expect(splitOptions('If $f(a) = 2$, find $a$.').options).toEqual([]);
  });
});

describe('parsePrintedSolutions', () => {
  it('reads the printed answer and worked solution of each numbered question', () => {
    const sols = parsePrintedSolutions('1. Ans. (c) $|A| = 4 - 6 = -2$\n2. (a) since $\\frac{d}{dx}\\sin x = \\cos x$\n3. Suppose $\\sqrt2 = p/q$ ...');
    expect(sols.get('1')).toEqual({ answer: 'C', solution: 'Ans. (c) $|A| = 4 - 6 = -2$' });
    expect(sols.get('2')!.answer).toBe('A');
    expect(sols.get('3')).toEqual({ answer: '', solution: 'Suppose $\\sqrt2 = p/q$ ...' });
  });

  it('reads an answer-key grid', () => {
    const sols = parsePrintedSolutions('ANSWER KEY\n1. (b) 2. (c) 3. (a)\n4. (d) 5. (b) 6. (a)');
    expect([...sols.entries()].map(([n, s]) => `${n}${s.answer}`)).toEqual(['1B', '2C', '3A', '4D', '5B', '6A']);
  });
});

describe('toCanonical', () => {
  it('keeps a printed answer letter only for a four-option question', () => {
    expect(toCanonical({ printedNumber: '1', content: 'Q', options: ['a', 'b', 'c', 'd'] }, { answer: 'B', solution: 's' })).toMatchObject({ type: 'SINGLE_CHOICE', correctAnswer: 'B', explanation: 's', explanationType: 'FULL' });
    expect(toCanonical({ printedNumber: '3', content: 'Prove it', options: [] }, { answer: 'B', solution: '' })).toMatchObject({ type: 'SUBJECTIVE', correctAnswer: '', explanationType: 'NONE' });
  });
});
