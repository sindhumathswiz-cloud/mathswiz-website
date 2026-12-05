import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { parseQuestionOptions } from '@/lib/arena-answer';
import { isAutoScored } from '@/lib/exam-scoring';
import { isWrittenType } from '@/lib/exam-view';
import { EXAM_MARKING, PAPER_EXAMS, type PaperExam } from '@/lib/past-paper';

/**
 * The past-paper bank: approved questions set in official papers (Question.paperExam / paperYear, lib/past-paper.ts),
 * browsed by exam, year and chapter, and the "Make my own test" builder that turns a selection into a real timed
 * test on the exam screen.
 *
 * Access follows practice: a Premium student sees every approved past-paper question; others see the public ones.
 */

export interface BankFilters {
  exam?: string | null;
  years?: number[];
  chapters?: string[];
}

export const PAGE_SIZE = 20;
export const MAX_TEST_QUESTIONS = 60;
export const MIN_TEST_QUESTIONS = 3;
/** A student may build this many tests a day. */
export const DAILY_TEST_LIMIT = 15;

export function bankWhere(filters: BankFilters, isPremium: boolean): Prisma.QuestionWhereInput {
  const where: Prisma.QuestionWhereInput = { status: 'APPROVED', paperExam: { not: null }, paperYear: { not: null } };
  if (!isPremium) where.scope = 'PUBLIC';
  if (filters.exam) where.paperExam = filters.exam;
  if (filters.years?.length) where.paperYear = { in: filters.years };
  if (filters.chapters?.length) where.topic = { in: filters.chapters };
  return where;
}

export interface BankFacets {
  exams: Array<{ exam: string; count: number }>;
  years: Array<{ year: number; count: number }>;
  chapters: Array<{ chapter: string; count: number }>;
}

/** Counts for the filter lists: exams overall; years and chapters within the chosen exam (and the other filter). */
export async function bankFacets(filters: BankFilters, isPremium: boolean): Promise<BankFacets> {
  const [exams, years, chapters] = await Promise.all([
    prisma.question.groupBy({ by: ['paperExam'], where: bankWhere({}, isPremium), _count: { _all: true } }),
    prisma.question.groupBy({ by: ['paperYear'], where: bankWhere({ exam: filters.exam, chapters: filters.chapters }, isPremium), _count: { _all: true } }),
    prisma.question.groupBy({ by: ['topic'], where: bankWhere({ exam: filters.exam, years: filters.years }, isPremium), _count: { _all: true } }),
  ]);
  const examOrder = (e: string) => { const i = PAPER_EXAMS.indexOf(e as PaperExam); return i < 0 ? 99 : i; };
  return {
    exams: exams.filter((e) => e.paperExam).map((e) => ({ exam: e.paperExam!, count: e._count._all })).sort((a, b) => examOrder(a.exam) - examOrder(b.exam)),
    years: years.filter((y) => y.paperYear).map((y) => ({ year: y.paperYear!, count: y._count._all })).sort((a, b) => b.year - a.year),
    chapters: chapters.filter((c) => c.topic).map((c) => ({ chapter: c.topic!, count: c._count._all })).sort((a, b) => a.chapter.localeCompare(b.chapter)),
  };
}

export interface BankQuestion {
  id: string;
  content: string;
  options: string[];
  type: string;
  difficulty: string;
  chapter: string | null;
  exam: string;
  year: number;
  session: string | null;
  hasSolution: boolean;
}

export async function bankPage(filters: BankFilters, isPremium: boolean, page: number): Promise<{ questions: BankQuestion[]; total: number }> {
  const where = bankWhere(filters, isPremium);
  const [rows, total] = await Promise.all([
    prisma.question.findMany({
      where,
      orderBy: [{ paperYear: 'desc' }, { topic: 'asc' }, { id: 'asc' }],
      skip: Math.max(0, page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, content: true, options: true, type: true, difficulty: true, topic: true, paperExam: true, paperYear: true, paperSession: true, explanation: true, correctAnswer: true },
    }),
    prisma.question.count({ where }),
  ]);
  return {
    total,
    questions: rows.map((q) => ({
      id: q.id,
      content: q.content,
      options: parseQuestionOptions(q.options),
      type: q.type,
      difficulty: q.difficulty,
      chapter: q.topic,
      exam: q.paperExam!,
      year: q.paperYear!,
      session: q.paperSession,
      hasSolution: Boolean(q.explanation?.trim() || q.correctAnswer?.trim()),
    })),
  };
}

/** The printed answer and solution of one bank question, or null when the student may not see it. */
export async function bankSolution(questionId: string, isPremium: boolean) {
  return prisma.question.findFirst({
    where: { id: questionId, ...bankWhere({}, isPremium) },
    select: { id: true, correctAnswer: true, explanation: true },
  });
}

export interface TestRequest extends BankFilters {
  exam: string;
  count: number;
  includeWritten: boolean;
  durationMinutes?: number | null;
}

/** Minutes a question of this type takes, for a test's default duration. */
function minutesFor(type: string, exam: PaperExam): number {
  if (type === 'LONG_ANSWER') return 10;
  if (type === 'SHORT_ANSWER' || type === 'SUBJECTIVE' || type === 'CASE_STUDY') return 5;
  if (type === 'VERY_SHORT_ANSWER') return 2;
  return EXAM_MARKING[exam].minutesPerQuestion;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export type BuildResult = { ok: true; testId: string; questionCount: number } | { ok: false; status: number; error: string };

/**
 * Builds a timed test from the bank for one student: questions picked at random from the filters, objective ones
 * marked with the exam's own marking, written ones (if asked for) kept for the student to check against the printed
 * solution. Saved as a published test assigned to that student alone, so it runs on the normal exam screen.
 */
export async function buildSelfMadeTest(studentId: string, studentClass: string | null, isPremium: boolean, request: TestRequest): Promise<BuildResult> {
  if (!PAPER_EXAMS.includes(request.exam as PaperExam)) return { ok: false, status: 400, error: 'Choose an exam' };
  const exam = request.exam as PaperExam;
  const count = Math.round(request.count);
  if (!Number.isFinite(count) || count < MIN_TEST_QUESTIONS || count > MAX_TEST_QUESTIONS) {
    return { ok: false, status: 400, error: `Choose between ${MIN_TEST_QUESTIONS} and ${MAX_TEST_QUESTIONS} questions` };
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const madeToday = await prisma.test.count({ where: { createdById: studentId, studentMade: true, createdAt: { gte: startOfDay } } });
  if (madeToday >= DAILY_TEST_LIMIT) return { ok: false, status: 429, error: `You can build ${DAILY_TEST_LIMIT} tests a day. Try again tomorrow.` };

  const candidates = await prisma.question.findMany({
    where: bankWhere(request, isPremium),
    select: { id: true, type: true, options: true, correctAnswer: true, topic: true },
  });
  const objective = candidates.filter((q) => isAutoScored(q.type, q.options) && q.correctAnswer?.trim());
  const written = request.includeWritten ? candidates.filter((q) => isWrittenType(q.type, q.options)) : [];
  const pool = shuffle([...objective, ...written]);
  if (pool.length < MIN_TEST_QUESTIONS) {
    return {
      ok: false,
      status: 404,
      error: objective.length === 0 && !request.includeWritten && candidates.length > 0
        ? 'These papers only have written-answer questions here. Tick "Include written answers" to practise them.'
        : 'Not enough questions match. Choose more years or chapters.',
    };
  }
  const picked = pool.slice(0, count);
  const pickedObjective = picked.filter((q) => isAutoScored(q.type, q.options) && q.correctAnswer?.trim());
  const pickedWritten = picked.filter((q) => !pickedObjective.includes(q));

  const marking = EXAM_MARKING[exam];
  const defaultMinutes = Math.ceil(picked.reduce((sum, q) => sum + minutesFor(q.type, exam), 0));
  const minutes = request.durationMinutes && request.durationMinutes >= 5 && request.durationMinutes <= 240 ? Math.round(request.durationMinutes) : Math.max(5, defaultMinutes);

  const years = [...new Set(request.years ?? [])].sort();
  const yearText = years.length === 0 ? 'all years' : years.length === 1 ? String(years[0]) : `${years[0]}–${years[years.length - 1]}`;
  const chapterText = request.chapters?.length === 1 ? ` · ${request.chapters[0]}` : request.chapters?.length ? ` · ${request.chapters.length} chapters` : '';

  const test = await prisma.$transaction(async (tx) => {
    const created = await tx.test.create({
      data: {
        title: `My test: ${exam} ${yearText}${chapterText}`,
        description: `Built from the past-paper bank: ${picked.length} questions from ${exam} papers (${yearText}).`,
        class: studentClass,
        mode: 'STRICT',
        duration: minutes,
        totalMarks: pickedObjective.length * marking.marks,
        isPublished: true,
        examPattern: exam,
        studentMade: true,
        createdById: studentId,
      },
      select: { id: true },
    });
    if (pickedObjective.length) {
      await tx.testSection.create({
        data: {
          testId: created.id,
          title: 'Objective questions',
          instructions: `Marked automatically: +${marking.marks} for a right answer${marking.negative ? `, −${marking.negative} for a wrong one` : ''}.`,
          marksPerQuestion: marking.marks,
          negativeMarks: marking.negative,
          questions: { create: pickedObjective.map((q, i) => ({ questionId: q.id, orderIndex: i })) },
        },
      });
    }
    if (pickedWritten.length) {
      await tx.testSection.create({
        data: {
          testId: created.id,
          title: 'Written answers',
          instructions: 'Not marked. Write your answer, then compare it with the printed solution in the review after you submit.',
          marksPerQuestion: 0,
          negativeMarks: 0,
          questions: { create: pickedWritten.map((q, i) => ({ questionId: q.id, orderIndex: i })) },
        },
      });
    }
    await tx.testAssignment.create({ data: { testId: created.id, studentId, maxAttempts: 1, kind: 'TEST' } });
    return created;
  });

  return { ok: true, testId: test.id, questionCount: picked.length };
}
