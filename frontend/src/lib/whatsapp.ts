import { UPI_PAYMENT } from '@/lib/payment-details';

/**
 * One-tap WhatsApp reminders. The app writes the message and opens WhatsApp with it (and the number) filled in; the
 * teacher presses send on her own phone. Nothing is sent by the app itself, so there is no WhatsApp Business account,
 * no template approval and no per-message charge.
 *
 * A link with a number opens that person's chat; a link without one lets her pick a chat, such as the batch group.
 */

/** An Indian mobile number as WhatsApp wants it (country code, digits only), or null if it isn't one. */
export function whatsappNumber(raw: string | null | undefined): string | null {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  return null;
}

export function whatsappLink(text: string, phone?: string | null): string {
  const number = whatsappNumber(phone);
  return `https://wa.me/${number ?? ''}?text=${encodeURIComponent(text)}`;
}

const rupees = (amount: number) => `₹${Math.round(amount).toLocaleString('en-IN')}`;
const date = (d: Date | string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const time = (d: Date | string) => new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function feeReminderText(input: { studentName: string; amount: number; dueDate?: Date | string | null; overdue: boolean; institute: string }): string {
  const when = input.dueDate ? (input.overdue ? `was due on ${date(input.dueDate)}` : `is due on ${date(input.dueDate)}`) : 'is due';
  return [
    `Hello, this is a reminder from ${input.institute}.`,
    `${input.studentName}'s fee of ${rupees(input.amount)} ${when}.`,
    `Please pay by UPI to ${UPI_PAYMENT.upiId} (${UPI_PAYMENT.payeeName}) or from Fee & Payments in the Mathswiz app, and enter the UPI reference there.`,
    'Thank you.',
  ].join('\n');
}

export function absenceText(input: { studentName: string; classTitle: string; when: Date | string; institute: string }): string {
  return `Hello, this is ${input.institute}. ${input.studentName} was absent from the class "${input.classTitle}" on ${time(input.when)}. If it was recorded, the recording is on Recorded Lectures in the Mathswiz app.`;
}

export function classReminderText(input: { batchName: string; title: string; when: Date | string; joinUrl?: string | null }): string {
  return `Reminder for ${input.batchName}: class "${input.title}" on ${time(input.when)}.${input.joinUrl ? `\nJoin: ${input.joinUrl}` : ''}`;
}

export function testReminderText(input: { batchName: string; title: string; deadline?: Date | string | null; homework: boolean }): string {
  const what = input.homework ? 'Homework' : 'Test';
  return `Reminder for ${input.batchName}: ${what} "${input.title}"${input.deadline ? ` is due by ${time(input.deadline)}` : ' is open'}. Do it in the Mathswiz app.`;
}
