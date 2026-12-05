import prisma from '@/lib/prisma';
import { completeJsonPrompt } from '@/lib/structure-questions';
import { parseQuestionOptions } from '@/lib/arena-answer';

/**
 * A draft answer to a student's doubt, written by AI for the TEACHER to check. It is saved on the doubt
 * (TeacherQuery.aiDraft) and shown only on the teacher's doubts screen; the student sees nothing until the teacher
 * sends a reply, edited or as it is. So an AI mistake never reaches a student unchecked.
 *
 * The draft leans on the question's printed answer and solution when the question has them, and is told to say
 * plainly when it is unsure rather than invent a final answer.
 */

const MAX_DOUBT_CHARS = 2000;

export function buildDraftPrompt(input: {
  doubt: string;
  question?: { content: string; options: string[]; correctAnswer: string | null; explanation: string | null } | null;
  hasPhoto: boolean;
}): string {
  const q = input.question;
  const questionBlock = q
    ? [
        'THE QUESTION:',
        q.content,
        q.options.length ? `OPTIONS:\n${q.options.map((o, i) => `(${String.fromCharCode(65 + i)}) ${o}`).join('\n')}` : '',
        q.correctAnswer ? `PRINTED ANSWER: ${q.correctAnswer}` : 'PRINTED ANSWER: none on file',
        q.explanation ? `PRINTED SOLUTION:\n${q.explanation}` : 'PRINTED SOLUTION: none on file',
      ].filter(Boolean).join('\n')
    : 'The doubt is not about a specific question in the app.';
  return `You are helping a mathematics teacher in India (Class 11-12, CBSE / JEE / NDA / CUET) answer a student's doubt.
Write a DRAFT reply that the teacher will read, correct if needed, and then send to the student in her own name.

Rules:
- Explain step by step, warmly and briefly, in simple English a Class 11-12 student follows. Use LaTeX between \\( \\) for maths.
- When a printed answer or solution is given below, base your reply on it and do not contradict it.
- If you are not sure of the final answer, say so plainly in a sentence starting "Teacher, please check:" instead of guessing.
- Address the student's actual confusion first, then show the key step they missed.
${input.hasPhoto ? '- The student also attached a photo of their working, which you cannot see. Mention that the teacher should look at it.\n' : ''}
${questionBlock}

THE STUDENT'S DOUBT:
${input.doubt.slice(0, MAX_DOUBT_CHARS)}

Reply in JSON only: {"draft": "<the reply to the student>"}`;
}

export function parseDraft(reply: string): string | null {
  try {
    const cleaned = reply.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    const parsed = JSON.parse(cleaned);
    const draft = typeof parsed?.draft === 'string' ? parsed.draft.trim() : '';
    return draft.length >= 10 ? draft : null;
  } catch {
    return null;
  }
}

/** Writes and saves the AI draft for one doubt. Returns whether a draft was saved; never throws. */
export async function draftDoubtAnswer(queryId: string): Promise<boolean> {
  try {
    const query = await prisma.teacherQuery.findUnique({ where: { id: queryId }, select: { id: true, content: true, questionId: true, imageUrl: true } });
    if (!query) return false;
    const question = query.questionId
      ? await prisma.question.findUnique({ where: { id: query.questionId }, select: { content: true, options: true, correctAnswer: true, explanation: true } })
      : null;
    const prompt = buildDraftPrompt({
      doubt: query.content,
      question: question ? { content: question.content, options: parseQuestionOptions(question.options), correctAnswer: question.correctAnswer, explanation: question.explanation } : null,
      hasPhoto: Boolean(query.imageUrl),
    });
    const { content, provider } = await completeJsonPrompt(prompt, (reply) => parseDraft(reply) != null);
    const draft = parseDraft(content);
    if (!draft) return false;
    await prisma.teacherQuery.update({ where: { id: queryId }, data: { aiDraft: draft, aiDraftProvider: provider, aiDraftedAt: new Date() } });
    return true;
  } catch (error) {
    console.error(`AI draft for doubt ${queryId} failed:`, error instanceof Error ? error.message : error);
    return false;
  }
}
