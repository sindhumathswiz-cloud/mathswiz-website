import { beforeEach, describe, expect, it, vi } from 'vitest';

const getServerSession = vi.fn();
const user = { findUnique: vi.fn() };
const question = { create: vi.fn() };
const test = { create: vi.fn() };
const recordAuditLog = vi.fn();

vi.mock('next-auth', () => ({ getServerSession }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/audit-log', () => ({ recordAuditLog, requestAuditContext: () => ({}) }));
vi.mock('@/lib/prisma', () => ({
  default: { user, $transaction: (fn: (tx: unknown) => unknown) => fn({ question, test }) },
}));

const body = {
  title: 'Unit test 3', className: 'Class 12', duration: 45, marksPerQuestion: 4, negativeMarks: 1,
  questions: [
    { content: 'The value of $\\sin 30^\\circ$ is', options: ['0', '1/2', '1', '2'], type: 'SINGLE_CHOICE', correctAnswer: 'B', explanation: 'Printed.' },
    { content: 'Find the derivative of $x^3$.', options: [], type: 'SUBJECTIVE', correctAnswer: '', explanation: '' },
  ],
};
const post = async (b: unknown) => {
  const { POST } = await import('./route');
  return POST(new Request('http://localhost/api/teacher/tests/from-pdf/save', { method: 'POST', body: JSON.stringify(b) }));
};

describe('POST /api/teacher/tests/from-pdf/save', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerSession.mockResolvedValue({ user: { id: 't1', role: 'TEACHER' } });
    user.findUnique.mockResolvedValue({ subscription: 'PREMIUM' });
    question.create.mockResolvedValueOnce({ id: 'q1' }).mockResolvedValueOnce({ id: 'q2' });
    test.create.mockResolvedValue({ id: 'test-1' });
  });

  it('is for premium teachers only', async () => {
    user.findUnique.mockResolvedValue({ subscription: 'FREE' });
    expect((await post(body)).status).toBe(403);
    expect(question.create).not.toHaveBeenCalled();
  });

  it('refuses a test that fails the checks, saving nothing', async () => {
    expect((await post({ ...body, title: '' })).status).toBe(400);
    expect(question.create).not.toHaveBeenCalled();
  });

  it('saves the questions as the teacher’s own drafts and a test of them in order', async () => {
    const res = await post(body);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ testId: 'test-1' });
    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ scope: 'TEACHER_PRIVATE', status: 'DRAFT', createdById: 't1', correctAnswer: 'B', class: 'Class 12' }),
    }));
    expect(question.create.mock.calls[1][0].data).toMatchObject({ correctAnswer: null, explanation: null });
    const data = test.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ title: 'Unit test 3', duration: 45, totalMarks: 8, isPublished: true, createdById: 't1' });
    expect(data.sections.create[0]).toMatchObject({
      marksPerQuestion: 4, negativeMarks: 1,
      questions: { create: [{ questionId: 'q1', orderIndex: 0 }, { questionId: 'q2', orderIndex: 1 }] },
    });
    expect(recordAuditLog).toHaveBeenCalledWith(expect.objectContaining({ action: 'TEST_CREATED_FROM_PDF', entityId: 'test-1' }));
  });
});
