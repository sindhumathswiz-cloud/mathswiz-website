import { isWrittenType } from '@/lib/exam-view';
import { NextResponse } from 'next/server';
import prisma from "@/lib/prisma";
import { getServerSession } from 'next-auth';
import { authOptions } from "@/lib/auth";
import { classifyErrorType, deriveConfidence, COMMON_MISTAKE_MIN_COUNT } from '@/lib/response-insight';
import { mistakesFromCards, isDueForReview } from '@/lib/mistake-queue';
import { analyseAttempt } from '@/lib/exam-analysis';
import { ntaPercentile, estimateFromTable } from '@/lib/percentile';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  try {
    const { attemptId } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const attempt = await prisma.testAttempt.findFirst({
      where: { id: attemptId, userId: session.user.id },
      include: {
        test: {
          include: {
            sections: {
                include: {
                    questions: {
                        include: {
                            question: true
                        }
                    }
                }
            }
          }
        },
        responses: {
          include: {
            question: true
          }
        }
      }
    });

    if (!attempt) return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });

    // Calculate Behavioral Analytics
    const answeredResponses = attempt.responses.filter((r: any) => r.timeSpent > 0);
    const times = answeredResponses.map((r: any) => r.timeSpent).sort((a: number, b: number) => a - b);
    const medianTime = times.length > 0 ? times[Math.floor(times.length / 2)] : 60;

    const stats = {
      perfect: 0,   // Correct + Reasonable Time
      wasted: 0,    // Incorrect + High Time
      overtime: 0,  // Correct + High Time
      tooFast: 0,   // Low Time (Guessing)
      skipped: attempt.totalSkipped,
      correct: attempt.totalCorrect,
      incorrect: attempt.totalIncorrect,
      totalScore: attempt.totalScore,
      medianTime
    };

    attempt.responses.forEach((r: any) => {
      if (r.status === 'SKIPPED' || r.status === 'OVER_LIMIT' || isWrittenType(r.question?.type, r.question?.options)) return;
      
      const isOvertime = r.timeSpent > medianTime * 1.5;
      const isTooFast = r.timeSpent < medianTime * 0.5;

      if (r.isCorrect) {
        if (isOvertime) stats.overtime++;
        else if (isTooFast) stats.tooFast++; // potentially a lucky guess
        else stats.perfect++;
      } else {
        if (isOvertime) stats.wasted++;
        else if (isTooFast) stats.tooFast++; // failed guess
      }
    });

    let rank: number | null = null;
    let totalTakers = 0;
    let mathswizPercentile: number | null = null;
    if (attempt.testId) {
      const cohortWhere = {
        testId: attempt.testId,
        status: { in: ['COMPLETED', 'SUBMITTED', 'AUTO_SUBMITTED'] },
      };
      const [higherScores, takers, atOrBelow] = await Promise.all([
        prisma.testAttempt.count({ where: { ...cohortWhere, totalScore: { gt: attempt.totalScore } } }),
        prisma.testAttempt.count({ where: cohortWhere }),
        prisma.testAttempt.count({ where: { ...cohortWhere, totalScore: { lte: attempt.totalScore } } }),
      ]);
      rank = higherScores + 1;
      totalTakers = takers;
      mathswizPercentile = ntaPercentile(atOrBelow, takers);
    }

    // An all-India estimate, only for a test modelled on an exam that an admin has entered a published
    // marks-to-percentile table for. Always shown as an estimate, with its source.
    let percentileEstimate: { label: string; sourceName: string; sourceUrl: string | null; maxMarks: number; equivalentMarks: number; percentile: number } | null = null;
    const examPattern = (attempt.test as any)?.examPattern as string | null | undefined;
    const testTotal = Number((attempt.test as any)?.totalMarks) || 0;
    if (examPattern && testTotal > 0) {
      const table = await prisma.percentileTable.findFirst({ where: { exam: examPattern, isActive: true }, orderBy: { updatedAt: 'desc' } });
      const estimate = table ? estimateFromTable(attempt.totalScore, testTotal, table) : null;
      if (table && estimate) {
        percentileEstimate = { label: table.label, sourceName: table.sourceName, sourceUrl: table.sourceUrl, maxMarks: table.maxMarks, ...estimate };
      }
    }

    // Per-response error type + confidence (Roadmap Phase 3 -- deterministic
    // heuristics from lib/response-insight.ts, not an LLM classification).
    // "Common mistake" needs to know, for each wrong pick in this attempt,
    // how many students (across all attempts) picked that same wrong
    // option -- one groupBy for the whole attempt rather than one query per
    // response.
    const wrongQuestionIds = [...new Set(
      attempt.responses.filter((r: any) => r.isCorrect === false && r.selectedOption != null && r.status !== 'OVER_LIMIT' && !isWrittenType(r.question?.type, r.question?.options)).map((r: any) => r.questionId)
    )];
    const commonMistakeGroups = wrongQuestionIds.length > 0 ? await prisma.testResponse.groupBy({
      by: ['questionId', 'selectedOption'],
      where: { questionId: { in: wrongQuestionIds }, isCorrect: false, selectedOption: { not: null }, status: { not: 'OVER_LIMIT' } },
      _count: { _all: true },
    }) : [];
    const commonMistakeCount = new Map<string, number>();
    for (const g of commonMistakeGroups) {
      if (g.selectedOption == null) continue;
      commonMistakeCount.set(`${g.questionId}:${g.selectedOption}`, g._count._all);
    }

    const responseInsights = attempt.responses.filter((r: any) => r.status !== 'OVER_LIMIT' && !isWrittenType(r.question?.type, r.question?.options)).map((r: any) => {
      const isSkipped = r.status === 'SKIPPED';
      const isCommonMistake = !isSkipped && !r.isCorrect && r.selectedOption != null &&
        (commonMistakeCount.get(`${r.questionId}:${r.selectedOption}`) ?? 0) >= COMMON_MISTAKE_MIN_COUNT;
      return {
        responseId: r.id,
        questionId: r.questionId,
        errorType: classifyErrorType({
          isCorrect: r.isCorrect,
          isSkipped,
          timeSpent: r.timeSpent,
          medianTime,
          isCommonMistake,
        }),
        confidence: isSkipped ? null : deriveConfidence({
          wasMarkedForReview: r.status === 'MARKED_FOR_REVIEW',
          timeSpent: r.timeSpent,
          medianTime,
        }),
      };
    });

    // Recommended next action: due mistakes first (there's already a
    // dedicated review flow for those), otherwise nudge toward the weakest
    // topic this attempt actually touched, otherwise nothing to flag.
    const spacedRepetitionCards = await prisma.spacedRepetitionCard.findMany({
      where: { userId: session.user.id, questionId: { not: null } },
      select: { questionId: true, lapses: true, lastReviewedAt: true, createdAt: true, dueAt: true },
    });
    const dueMistakes = mistakesFromCards(spacedRepetitionCards as { questionId: string; lapses: number; lastReviewedAt: Date | null; createdAt: Date; dueAt: Date }[]).filter((e) => isDueForReview(e));

    let recommendedAction: { type: 'REVIEW_MISTAKES'; count: number } | { type: 'PRACTICE_WEAK_TOPIC'; topic: string } | { type: 'KEEP_GOING' };
    if (dueMistakes.length > 0) {
      recommendedAction = { type: 'REVIEW_MISTAKES', count: dueMistakes.length };
    } else {
      const attemptTopics = [...new Set(attempt.responses.map((r: any) => r.question?.topic).filter(Boolean))] as string[];
      const weakest = attemptTopics.length > 0 ? await prisma.studentProgress.findFirst({
        where: { userId: session.user.id, topic: { in: attemptTopics } },
        orderBy: { masteryScore: 'asc' },
        select: { topic: true },
      }) : null;
      recommendedAction = weakest ? { type: 'PRACTICE_WEAK_TOPIC', topic: weakest.topic } : { type: 'KEEP_GOING' };
    }

    // Exam-quality analysis (negative-marking cost, accuracy by difficulty, guesses, marks within reach): a pure
    // re-reading of the marks stored at submission, so it only applies to attempts of a real test.
    const insightByQuestion = new Map(responseInsights.map((ri) => [ri.questionId, ri.errorType]));
    const examAnalysis = attempt.test ? analyseAttempt({
      medianTime,
      sections: attempt.test.sections.map((s: any) => ({
        id: s.id,
        title: s.title,
        marksPerQuestion: s.marksPerQuestion,
        negativeMarks: s.negativeMarks,
        attemptLimit: s.attemptLimit ?? null,
        questions: s.questions.map((tq: any) => ({ questionId: tq.questionId, choiceGroup: tq.choiceGroup ?? null })),
      })),
      responses: attempt.responses.map((r: any) => ({
        questionId: r.questionId,
        status: r.status,
        isCorrect: r.isCorrect,
        marksAwarded: r.marksAwarded,
        timeSpent: r.timeSpent,
        topic: r.question?.topic ?? null,
        difficulty: r.question?.difficulty ?? null,
        isWritten: isWrittenType(r.question?.type, r.question?.options),
        errorType: insightByQuestion.get(r.questionId) ?? null,
      })),
    }) : null;

    return NextResponse.json({ attempt, behavioral: stats, rank, totalTakers, mathswizPercentile, percentileEstimate, responseInsights, recommendedAction, examAnalysis });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
