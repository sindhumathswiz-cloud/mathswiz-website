import type { CanonicalQuestion } from './extract-normalizer';
import type { ExtractedPageQuestion } from './extract-book-page';
import { analyzeQuestion } from './question-qa';
import { computeContentHash } from './question-classifier';

/**
 * Reads questions out of neatly numbered text (NCERT exercises, official CBSE / JEE / NDA papers) with patterns, no AI:
 * free, and nothing can be made up. Returns null whenever the text does not look cleanly numbered, so the caller falls
 * back to the AI. Being sure matters more than finding something: a wrong split would mix theory text into questions.
 */

export interface PatternQuestion {
  printedNumber: string;
  content: string;
  options: string[];
}

// "1.", "1)", "Q1", "Q.1", "Q 1:", "Question 1." at the start of a line. A bare number needs its "." or ")", and never
// "3.1" (a section heading) or "2 + 3" (a line of working).
const QUESTION_START = /^\s*(?:\*\*)?(?:Q(?:uestion)?\s*\.?\s*(\d{1,3})(?!\.?\d)\s*[.):]?|(\d{1,3})(?!\.\d)\s*[.)])\s*(?:\*\*)?\s*(.*)$/i;
// Headings and notes between questions that belong to no question.
const SECTION_LINE = /^\s*(?:#+\s*)?(?:\*\*)?\s*(?:SECTION\s*[-–]?\s*[A-E]\b|PART\s*[-–]?\s*[A-C]\b|This section (?:comprises|consists|contains)|(?:Section|Part)\s*[A-E]\s+(?:comprises|consists|contains)|Mathematics\s*$|Physics\s*$|Chemistry\s*$)/i;
// A preamble that is only paper instructions can be dropped; any other text before the first question means the text
// is not a clean question list (a theory page, a worked example).
const PAPER_PREAMBLE = /instructions|time allowed|maximum marks|max\.? marks|question paper|roll no|candidates|exercise/i;
// Worked examples and solutions inside a question block mean the patterns cannot tell question from explanation.
const NOT_A_QUESTION_LIST = /^\s*(?:#+\s*)?(?:\*\*)?\s*(?:Example\s*\d|Solution\b|Sol\.)/im;
const INSTRUCTION_WORDS = /question paper|internal choice|calculator|general instructions|this paper|is compulsory|are compulsory/i;
const PAGE_MARKER = /^=== PAGE \d+ ===$/;
const MAX_PREAMBLE_CHARS = 400;
const OPTION_LABELS = [['a', 'b', 'c', 'd'], ['A', 'B', 'C', 'D'], ['1', '2', '3', '4']];

/** True for a line written mostly in Devanagari: the Hindi copy of a bilingual paper's question. */
function isHindiLine(line: string): boolean {
  const letters = line.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const devanagari = letters.filter((c) => /[\u0900-\u097F]/.test(c)).length;
  return devanagari / letters.length > 0.5;
}

/** Splits "stem (a) x (b) y (c) z (d) w" into the stem and four options, when all four labels appear in order. */
export function splitOptions(text: string): { stem: string; options: string[] } {
  for (const labels of OPTION_LABELS) {
    const positions: Array<{ start: number; end: number }> = [];
    let from = 0;
    for (const label of labels) {
      const re = new RegExp(`(^|[^\\w\\\\])\\(${label}\\)`, 'g');
      re.lastIndex = from;
      const m = re.exec(text);
      if (!m) break;
      const start = m.index + m[1].length;
      positions.push({ start, end: start + label.length + 2 });
      from = start + label.length + 2;
    }
    if (positions.length === 4) {
      const options = positions.map((p, i) => text.slice(p.end, positions[i + 1]?.start ?? text.length).trim());
      if (options.every(Boolean)) return { stem: text.slice(0, positions[0].start).trim(), options };
    }
  }
  return { stem: text.trim(), options: [] };
}

/** The numbered blocks of a text, in order, or null if the numbering is not one clean run 1, 2, 3... */
function numberedBlocks(text: string): { preamble: string; blocks: Array<{ number: string; lines: string[] }> } | null {
  const blocks: Array<{ number: string; lines: string[] }> = [];
  const preamble: string[] = [];
  let instructionsDropped = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (PAGE_MARKER.test(line.trim()) || SECTION_LINE.test(line) || isHindiLine(line)) continue;
    const m = QUESTION_START.exec(line);
    const number = m ? (m[1] ?? m[2]) : null;
    const expected = blocks.length === 0 ? null : Number(blocks[blocks.length - 1].number) + 1;
    // Numbering that starts again at 1 after numbered instructions: those were not questions. Once only, and only when
    // they read like instructions, so a solution's own "1." step never throws the questions away.
    if (m && number === '1' && blocks.length > 0 && !instructionsDropped
      && INSTRUCTION_WORDS.test(blocks.flatMap((b) => b.lines).join(' '))) {
      preamble.push(...blocks.flatMap((b) => [`${b.number}.`, ...b.lines]));
      blocks.length = 0;
      instructionsDropped = true;
    }
    const expectedNow = blocks.length === 0 ? null : expected;
    // A number starts a new question only when it is the next one in the run: "2." inside a solution is not Q2.
    if (m && number && (expectedNow === null || Number(number) === expectedNow)) {
      blocks.push({ number, lines: m[3] ? [m[3]] : [] });
    } else if (blocks.length) {
      blocks[blocks.length - 1].lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  return blocks.length ? { preamble: preamble.join('\n').trim(), blocks } : null;
}

/**
 * `maxPreambleChars`: how much text other than paper instructions may come before the first question. A whole uploaded
 * paper allows a title block; a batch of book pages allows only a running header, as more is the end of a question.
 */
export function splitNumberedQuestions(text: string, { maxPreambleChars = MAX_PREAMBLE_CHARS } = {}): PatternQuestion[] | null {
  const parsed = numberedBlocks(text);
  if (!parsed || parsed.blocks.length < 2) return null;
  const { preamble, blocks } = parsed;
  if (preamble.length > maxPreambleChars && !PAPER_PREAMBLE.test(preamble)) return null;
  const questions = blocks.map((b) => {
    const { stem, options } = splitOptions(b.lines.join('\n'));
    return { printedNumber: b.number, content: stem, options };
  });
  if (questions.some((q) => !q.content || NOT_A_QUESTION_LIST.test(q.content))) return null;
  return questions;
}

export interface PrintedSolution {
  answer: string;
  solution: string;
}

// "Ans. (b)", "Answer: B", "Correct option is (c)", "Option (d) is correct".
const ANSWER_IN_SOLUTION = /\b(?:Ans(?:wer)?|Correct\s+(?:option|answer)(?:\s+is)?)\s*[:.\-]?\s*\(?([A-Da-d1-4])\)?(?![\w])|\bOption\s*\(?([A-Da-d1-4])\)?\s+is\s+correct/i;
// "1. (b)", "1 (b)", "1-b", "1) c" pairs of an answer key.
const KEY_PAIR = /(?:^|[\s|,;])(\d{1,3})\s*[.):\-]?\s*\(?([A-Da-d])\)?(?=[\s|,;]|$)/g;

const toLetter = (a: string) => (/^[1-4]$/.test(a) ? 'ABCD'[Number(a) - 1] : a.toUpperCase());

/**
 * Printed answers and solutions by question number: from a solutions file numbered like the paper, or from an answer
 * key of "1. (b) 2. (c)" pairs. Only what is printed is returned; a number with no printed answer gets "".
 */
export function parsePrintedSolutions(text: string): Map<string, PrintedSolution> {
  const out = new Map<string, PrintedSolution>();
  const parsed = numberedBlocks(text);
  for (const b of parsed?.blocks ?? []) {
    const solution = b.lines.join('\n').trim();
    const m = ANSWER_IN_SOLUTION.exec(solution) ?? /^\(?([A-Da-d])\)?(?:\s|$)/.exec(solution);
    out.set(b.number, { answer: m ? toLetter(m[1] ?? m[2]) : '', solution });
  }
  // An answer-key grid: many short pairs, mostly in order. Fills answers the numbered blocks did not have.
  const pairs = [...text.matchAll(KEY_PAIR)].map((m) => ({ number: m[1], answer: toLetter(m[2]) }));
  const inOrder = pairs.filter((p, i) => i === 0 || Number(p.number) === Number(pairs[i - 1].number) + 1).length;
  if (pairs.length >= 5 && inOrder / pairs.length >= 0.8) {
    for (const p of pairs) {
      const existing = out.get(p.number);
      if (!existing) out.set(p.number, { answer: p.answer, solution: '' });
      else if (!existing.answer) existing.answer = p.answer;
    }
  }
  return out;
}

/** A pattern-read question in the shape the rest of the pipeline uses. Choice letters only for four options. */
export function toCanonical(q: PatternQuestion, printed?: PrintedSolution): CanonicalQuestion {
  const isChoice = q.options.length === 4;
  const answer = printed?.answer && /^[A-D]$/.test(printed.answer) ? printed.answer : '';
  const explanation = printed?.solution ?? '';
  return {
    questionContent: q.content,
    type: isChoice ? 'SINGLE_CHOICE' : 'SUBJECTIVE',
    difficulty: 'MEDIUM',
    options: q.options,
    correctAnswer: isChoice ? answer : '',
    explanation,
    explanationType: explanation ? 'FULL' : 'NONE',
    tags: [],
    topic: '',
    method: '',
    printedNumber: q.printedNumber,
  };
}

/** The same hash and checks the AI path gives each question (lib/extract-book-page structurePageQuestions). */
export function toExtracted(question: CanonicalQuestion): ExtractedPageQuestion {
  return {
    question,
    contentHash: computeContentHash(question.questionContent),
    qaIssues: analyzeQuestion({ content: question.questionContent, options: question.options, correctAnswer: question.correctAnswer, explanation: question.explanation, type: question.type }),
  };
}
