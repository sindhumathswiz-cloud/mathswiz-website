import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import type { QuestionType } from '@prisma/client';
import prisma from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { requirePremiumTeacher } from '@/lib/teacher-api-guard';
import { recordAuditLog, requestAuditContext } from '@/lib/audit-log';
import { computeContentHash } from '@/lib/question-classifier';
import { readTestFromPaper } from '@/lib/paper-to-test';

const FROM_PAPER_TAG = 'From uploaded paper';

/**
 * Saves the questions a teacher checked after uploading a paper as their own private questions, and a published test
 * of them in one section. Students see it only once it is assigned, from the test's Assign page.
 */
export async function POST(req: Request) {
  const guard = await requirePremiumTeacher(await getServerSession(authOptions));
  if (!guard.ok) return guard.response;
  const { userId, role } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const parsed = readTestFromPaper(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const t = parsed.value;

  const test = await prisma.$transaction(async (tx) => {
    const questionIds: string[] = [];
    for (const q of t.questions) {
      const created = await tx.question.create({
        data: {
          content: q.content,
          contentHash: computeContentHash(q.content),
          options: q.options,
          correctAnswer: q.correctAnswer || null,
          explanation: q.explanation || null,
          type: q.type as QuestionType,
          difficulty: 'MEDIUM',
          subject: 'Mathematics',
          class: t.className,
          tags: [FROM_PAPER_TAG],
          scope: 'TEACHER_PRIVATE',
          status: 'DRAFT',
          createdById: userId,
        },
        select: { id: true },
      });
      questionIds.push(created.id);
    }
    return tx.test.create({
      data: {
        title: t.title,
        class: t.className,
        duration: t.duration,
        totalMarks: t.questions.length * t.marksPerQuestion,
        isPublished: true,
        createdById: userId,
        sections: {
          create: [{
            title: 'Questions',
            marksPerQuestion: t.marksPerQuestion,
            negativeMarks: t.negativeMarks,
            questions: { create: questionIds.map((questionId, orderIndex) => ({ questionId, orderIndex })) },
          }],
        },
      },
      select: { id: true },
    });
  }, { timeout: 60_000 });

  await recordAuditLog({
    actorId: userId,
    actorRole: role,
    action: 'TEST_CREATED_FROM_PDF',
    entityType: 'Test',
    entityId: test.id,
    metadata: { questions: t.questions.length },
    ...requestAuditContext(req),
  });

  return NextResponse.json({ testId: test.id }, { status: 201 });
}
