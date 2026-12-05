import { PAYMENT_PENDING_VERIFICATION } from '@/lib/payment-details';

/**
 * Which fees are still due, from the payment records (PaymentRecord): overdue (unpaid and past its due date), due
 * soon (within DUE_SOON_DAYS), and reported by UPI but not yet confirmed (not counted as due: the money may well have
 * arrived, it only needs checking).
 */

export const DUE_SOON_DAYS = 7;

export interface FeeRecord { id: string; amount: number; status: string; dueDate: Date | string | null; description?: string | null }

export type DueState = 'OVERDUE' | 'DUE_SOON' | 'LATER' | 'TO_CONFIRM' | 'PAID';

export function dueState(record: FeeRecord, now: Date = new Date()): DueState {
  if (record.status === 'PAID') return 'PAID';
  if (record.status === PAYMENT_PENDING_VERIFICATION) return 'TO_CONFIRM';
  const due = record.dueDate ? new Date(record.dueDate) : null;
  if (record.status === 'UNPAID' || (due && due.getTime() < now.getTime())) return 'OVERDUE';
  if (due && due.getTime() - now.getTime() <= DUE_SOON_DAYS * 24 * 60 * 60 * 1000) return 'DUE_SOON';
  return 'LATER';
}

export interface DuesSummary {
  overdue: number;
  dueSoon: number;
  later: number;
  toConfirm: number;
  paid: number;
  /** The earliest unpaid due date, for the reminder. */
  nextDueDate: Date | null;
}

export function summariseDues(records: FeeRecord[], now: Date = new Date()): DuesSummary {
  const summary: DuesSummary = { overdue: 0, dueSoon: 0, later: 0, toConfirm: 0, paid: 0, nextDueDate: null };
  for (const r of records) {
    const state = dueState(r, now);
    const amount = Number(r.amount) || 0;
    if (state === 'OVERDUE') summary.overdue += amount;
    else if (state === 'DUE_SOON') summary.dueSoon += amount;
    else if (state === 'LATER') summary.later += amount;
    else if (state === 'TO_CONFIRM') summary.toConfirm += amount;
    else summary.paid += amount;
    if ((state === 'OVERDUE' || state === 'DUE_SOON' || state === 'LATER') && r.dueDate) {
      const d = new Date(r.dueDate);
      if (!summary.nextDueDate || d < summary.nextDueDate) summary.nextDueDate = d;
    }
  }
  return summary;
}
