import { describe, expect, it, vi } from 'vitest';
import { classOfBatch, openClassContent } from './batch-access';

const dbWith = (batch: { name: string; class: string | null }) => ({
  batchEnrollment: { findUniqueOrThrow: vi.fn().mockResolvedValue({ studentId: 's1', batch }) },
  user: { update: vi.fn() },
});

describe('batch access', () => {
  it('reads the class from the batch, or from its name', () => {
    expect(classOfBatch({ name: 'XI Panache 26-27', class: null })).toBe('Class 11');
    expect(classOfBatch({ name: 'XII Excellence ( 2026-27 )', class: null })).toBe('Class 12');
    expect(classOfBatch({ name: 'XI Panache', class: 'Class 12' })).toBe('Class 12');
    expect(classOfBatch({ name: 'Weekend', class: null })).toBeNull();
  });

  it('opens the batch class content for the student, and leaves their class alone when the batch has none', async () => {
    const db = dbWith({ name: 'XII Excellence', class: null });
    await openClassContent(db as never, 'e1');
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: 's1' }, data: { subscription: 'PREMIUM', class: 'Class 12' } });
    const other = dbWith({ name: 'Weekend', class: null });
    await openClassContent(other as never, 'e1');
    expect(other.user.update).toHaveBeenCalledWith({ where: { id: 's1' }, data: { subscription: 'PREMIUM' } });
  });
});
