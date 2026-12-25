import type { Prisma } from '@prisma/client';

/** "Class 11" or "Class 12": the batch's own class, or the one its name starts with ("XII Excellence"). */
export function classOfBatch(batch: { name: string; class: string | null }): string | null {
  if (batch.class) return batch.class;
  if (/^\s*XII\b/i.test(batch.name)) return 'Class 12';
  if (/^\s*XI\b/i.test(batch.name)) return 'Class 11';
  return null;
}

/**
 * A student accepted into a batch gets everything on the website for that class, free. Call it wherever an enrolment
 * becomes APPROVED. The student's class follows the batch, because it decides which class's content they see.
 * shortcut: leaving a batch does not take the access away, add that when plans carry an end date.
 */
export async function openClassContent(db: Prisma.TransactionClient, enrollmentId: string): Promise<void> {
  const enrollment = await db.batchEnrollment.findUniqueOrThrow({
    where: { id: enrollmentId },
    select: { studentId: true, batch: { select: { name: true, class: true } } },
  });
  const batchClass = classOfBatch(enrollment.batch);
  await db.user.update({
    where: { id: enrollment.studentId },
    data: { subscription: 'PREMIUM', ...(batchClass ? { class: batchClass } : {}) },
  });
}
