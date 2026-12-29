import { chunkMarkdown } from './markdown-chunker';
import { structureQuestions } from './structure-questions';
import type { CanonicalQuestion } from './extract-normalizer';
import { parsePrintedSolutions, splitNumberedQuestions, toCanonical, type PrintedSolution } from './pattern-questions';

/**
 * A teacher's uploaded test paper (and its solutions) turned into questions for an online test. The patterns read a
 * neatly numbered paper for free; anything else goes to the AI. Answers and solutions come only from what is printed:
 * the paper itself, or the solutions file matched by question number. The teacher checks every one before saving.
 */

export interface PaperQuestion {
  printedNumber: string;
  content: string;
  options: string[];
  type: string;
  correctAnswer: string;
  explanation: string;
}

export interface ReadPaper {
  method: 'patterns' | 'ai';
  questions: PaperQuestion[];
}

const digits = (n: string) => n.replace(/\D/g, '');

function fillFromPrinted(q: CanonicalQuestion, printed: PrintedSolution | undefined): CanonicalQuestion {
  if (!printed) return q;
  const isChoice = q.options.length > 0;
  return {
    ...q,
    correctAnswer: q.correctAnswer || (isChoice && /^[A-D]$/.test(printed.answer) ? printed.answer : ''),
    explanation: q.explanation || printed.solution,
  };
}

export async function readTestPaper(paper: string, solutions: string | null): Promise<ReadPaper> {
  const printed = solutions ? parsePrintedSolutions(solutions) : new Map<string, PrintedSolution>();
  const byPattern = splitNumberedQuestions(paper);
  let method: ReadPaper['method'] = 'patterns';
  let questions: CanonicalQuestion[];
  if (byPattern) {
    questions = byPattern.map((q) => toCanonical(q, printed.get(q.printedNumber)));
  } else {
    method = 'ai';
    questions = [];
    const seen = new Set<string>();
    // One chunk at a time: the free AI tier allows only a few calls a minute.
    for (const chunk of chunkMarkdown(paper, 6000, 1)) {
      for (const q of await structureQuestions(chunk)) {
        const key = q.questionContent.toLowerCase().replace(/\s+/g, ' ');
        if (seen.has(key)) continue; // the chunks overlap
        seen.add(key);
        questions.push(fillFromPrinted(q, printed.get(digits(q.printedNumber))));
      }
    }
  }
  return {
    method,
    questions: questions.map((q) => ({
      printedNumber: q.printedNumber,
      content: q.questionContent,
      options: q.options,
      type: q.type,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    })),
  };
}

// The question types a saved test question may have; anything else the browser sends is refused.
const TYPES = new Set(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'INTEGER', 'TRUE_FALSE', 'ASSERTION_REASONING', 'CASE_STUDY', 'FILL_IN_BLANKS', 'SHORT_ANSWER', 'LONG_ANSWER', 'SUBJECTIVE']);
const CLASSES = new Set(['Class 11', 'Class 12']);
const MAX_QUESTIONS = 200;

export interface TestFromPaper {
  title: string;
  className: string;
  duration: number;
  marksPerQuestion: number;
  negativeMarks: number;
  questions: Array<{ content: string; options: string[]; type: string; correctAnswer: string; explanation: string }>;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Checks what the teacher's browser sends to save: the reviewed questions and the test's settings. */
export function readTestFromPaper(body: unknown): { ok: true; value: TestFromPaper } | { ok: false; error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const title = str(b.title, 200);
  if (!title) return { ok: false, error: 'Give the test a title.' };
  const className = CLASSES.has(String(b.className)) ? String(b.className) : 'Class 12';
  const duration = Number(b.duration);
  if (!Number.isInteger(duration) || duration < 5 || duration > 600) return { ok: false, error: 'Duration must be 5 to 600 minutes.' };
  const marksPerQuestion = Number(b.marksPerQuestion);
  if (!(marksPerQuestion > 0 && marksPerQuestion <= 100)) return { ok: false, error: 'Marks per question must be more than 0 and at most 100.' };
  const negativeMarks = Number(b.negativeMarks);
  if (!(negativeMarks >= 0 && negativeMarks <= marksPerQuestion)) return { ok: false, error: 'Negative marks must be between 0 and the marks per question.' };
  if (!Array.isArray(b.questions) || b.questions.length === 0) return { ok: false, error: 'Keep at least one question.' };
  if (b.questions.length > MAX_QUESTIONS) return { ok: false, error: `A test can have at most ${MAX_QUESTIONS} questions.` };

  const questions: TestFromPaper['questions'] = [];
  for (const [i, raw] of b.questions.entries()) {
    const q = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const content = str(q.content, 20000);
    if (!content) return { ok: false, error: `Question ${i + 1} has no text.` };
    const options = Array.isArray(q.options) ? q.options.slice(0, 10).map((o) => str(o, 2000)).filter(Boolean) : [];
    const type = TYPES.has(String(q.type)) ? String(q.type) : options.length ? 'SINGLE_CHOICE' : 'SUBJECTIVE';
    const correctAnswer = str(q.correctAnswer, 500);
    if (options.length && correctAnswer && !/^[A-J](,[A-J])*$/.test(correctAnswer)) return { ok: false, error: `Question ${i + 1}: the answer must be an option letter.` };
    questions.push({ content, options, type, correctAnswer, explanation: str(q.explanation, 20000) });
  }
  return { ok: true, value: { title, className, duration, marksPerQuestion, negativeMarks, questions } };
}
