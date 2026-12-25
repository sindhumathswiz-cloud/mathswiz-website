import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getServerSession, user, batchEnrollment } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  user: { update: vi.fn(), delete: vi.fn() },
  batchEnrollment: { update: vi.fn(), findUniqueOrThrow: vi.fn() },
}));
vi.mock('next-auth', () => ({ getServerSession }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/auth', () => ({ authOptions: {} }));
vi.mock('@/lib/prisma', () => {
  const db = { user, batchEnrollment };
  return { default: { ...db, $transaction: (fn: (tx: typeof db) => unknown) => fn(db) } };
});

import { deleteUserAction, toggleEnrollmentStatusAction, toggleUserBlockAction, updateUserDetailsAction } from './userActions';

describe('admin user actions', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([null, { user: { id: 's', role: 'STUDENT' } }, { user: { id: 't', role: 'TEACHER' } }])('refuses anyone but an admin (%j)', async (session) => {
    getServerSession.mockResolvedValue(session);
    const results = await Promise.all([
      updateUserDetailsAction('u1', { password: 'x' }), deleteUserAction('u1'), toggleUserBlockAction('u1', true), toggleEnrollmentStatusAction('e1', 'APPROVED'),
    ]);
    results.forEach((r) => expect(r).toEqual({ error: 'Only an admin can do this.' }));
    expect(user.update).not.toHaveBeenCalled();
    expect(user.delete).not.toHaveBeenCalled();
    expect(batchEnrollment.update).not.toHaveBeenCalled();
  });

  it('opens the class content when an admin approves an enrolment, and not when it is rejected', async () => {
    getServerSession.mockResolvedValue({ user: { id: 'a', role: 'ADMIN' } });
    batchEnrollment.findUniqueOrThrow.mockResolvedValue({ studentId: 's1', batch: { name: 'XI Panache', class: null } });
    expect(await toggleEnrollmentStatusAction('e1', 'REJECTED')).toEqual({ success: true });
    expect(user.update).not.toHaveBeenCalled();
    expect(await toggleEnrollmentStatusAction('e1', 'APPROVED')).toEqual({ success: true });
    expect(user.update).toHaveBeenCalledWith({ where: { id: 's1' }, data: { subscription: 'PREMIUM', class: 'Class 11' } });
  });
});
