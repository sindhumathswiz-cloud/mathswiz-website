import { describe, expect, it } from 'vitest';
import { absenceText, feeReminderText, whatsappLink, whatsappNumber } from './whatsapp';
import { dueState, summariseDues } from './fee-dues';

describe('whatsappNumber', () => {
  it.each([
    ['9434289963', '919434289963'],
    ['+91 94342 89963', '919434289963'],
    ['094342-89963', '919434289963'],
    ['919434289963', '919434289963'],
  ])('reads %s', (raw, expected) => expect(whatsappNumber(raw)).toBe(expected));

  it.each(['12345', '5434289963', '', null])('rejects %s', (raw) => expect(whatsappNumber(raw)).toBeNull());
});

describe('whatsappLink', () => {
  it('opens the person\'s chat with the message filled in', () => {
    expect(whatsappLink('Hi & bye', '9434289963')).toBe('https://wa.me/919434289963?text=Hi%20%26%20bye');
  });

  it('lets the teacher pick a chat (the batch group) when there is no number', () => {
    expect(whatsappLink('Class at 5')).toBe('https://wa.me/?text=Class%20at%205');
  });
});

describe('message texts', () => {
  it('a fee reminder names the student, amount, date and how to pay', () => {
    const text = feeReminderText({ studentName: 'Asha', amount: 5000, dueDate: '2026-11-20', overdue: true, institute: "Sindhu's Mathswiz Classes" });
    expect(text).toContain("Asha's fee of ₹5,000 was due on");
    expect(text).toContain('9434289963@hdfc');
  });

  it('an absence note names the class', () => {
    expect(absenceText({ studentName: 'Asha', classTitle: 'Integrals', when: '2026-11-29T11:30:00Z', institute: 'Mathswiz' })).toContain('"Integrals"');
  });
});

describe('fee dues', () => {
  const now = new Date('2026-11-29T12:00:00Z');

  it('sorts each record into overdue, due soon, later, to confirm or paid', () => {
    expect(dueState({ id: 'a', amount: 1, status: 'UPCOMING', dueDate: '2026-11-01' }, now)).toBe('OVERDUE');
    expect(dueState({ id: 'b', amount: 1, status: 'UNPAID', dueDate: null }, now)).toBe('OVERDUE');
    expect(dueState({ id: 'c', amount: 1, status: 'UPCOMING', dueDate: '2026-12-03' }, now)).toBe('DUE_SOON');
    expect(dueState({ id: 'd', amount: 1, status: 'UPCOMING', dueDate: '2027-01-15' }, now)).toBe('LATER');
    expect(dueState({ id: 'e', amount: 1, status: 'PENDING_VERIFICATION', dueDate: '2026-11-01' }, now)).toBe('TO_CONFIRM');
    expect(dueState({ id: 'f', amount: 1, status: 'PAID', dueDate: '2026-11-01' }, now)).toBe('PAID');
  });

  it('adds up the amounts and finds the earliest unpaid due date', () => {
    const s = summariseDues([
      { id: 'a', amount: 5000, status: 'UPCOMING', dueDate: '2026-11-01' },
      { id: 'b', amount: 3000, status: 'UPCOMING', dueDate: '2026-12-03' },
      { id: 'c', amount: 2000, status: 'PENDING_VERIFICATION', dueDate: '2026-10-01' },
      { id: 'd', amount: 4000, status: 'PAID', dueDate: '2026-09-01' },
    ], now);
    expect(s).toMatchObject({ overdue: 5000, dueSoon: 3000, later: 0, toConfirm: 2000, paid: 4000 });
    expect(s.nextDueDate?.toISOString().slice(0, 10)).toBe('2026-11-01');
  });
});
