/**
 * Pure mapping for importing fee records exported from Classplus DIY into Mathswiz PaymentRecords
 * (scripts/import-classplus-fees.ts does the reading and the database work). Nothing here touches the database.
 *
 * How a Classplus row becomes a PaymentRecord:
 *   student   matched by 10-digit Indian mobile number (User.mobileNumber, else User.phone); test accounts
 *             (999000000x) are never imported
 *   batch     the Classplus batch/course name, looked up in an explicit name map first, then by exact
 *             (case- and space-insensitive) Mathswiz Batch name; the student must already be enrolled in it
 *   status    Paid → PAID; Overdue → UNPAID; Due/Pending/Unpaid → UNPAID if the due date has passed, else
 *             UPCOMING; Upcoming → UPCOMING. Anything else (partly paid, refunded, cancelled, unknown) is not
 *             guessed: the row is listed for the teacher to decide
 *   reference the UPI/transaction reference, cleaned the same way students' own reports are
 *
 * Imported records are tagged recordedBy = "CLASSPLUS:<key>", where the key is stable across re-exports of the same
 * fee (it does not depend on status or paid date), so a second run updates its own records instead of adding new ones
 * and never touches a record the import did not create.
 */
import { createHash } from 'node:crypto';
import { normalizeUpiReference } from './payment-details';

export const IMPORT_TAG_PREFIX = 'CLASSPLUS:';
export const TEST_ACCOUNT_MOBILE = /^999000000\d$/;

export type MathswizFeeStatus = 'PAID' | 'UNPAID' | 'UPCOMING';

/** One fee row as read from the Classplus export, before matching. Column names are resolved in the script. */
export type ClassplusFeeRow = {
  rowNumber: number;
  /** Classplus's own id for the fee/installment/transaction, when the export has one. */
  sourceId?: string | null;
  studentName?: string | null;
  mobile?: string | null;
  batchName?: string | null;
  /** Installment or fee name, e.g. "Installment 2" or "December fee". */
  label?: string | null;
  amount?: string | number | null;
  dueDate?: string | Date | null;
  paidDate?: string | Date | null;
  status?: string | null;
  reference?: string | null;
  paymentMode?: string | null;
};

/** A 10-digit Indian mobile number from whatever Classplus wrote (+91, 0-prefix, spaces, dashes), or null. */
export function normalizeMobile(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  let digits = String(input).replace(/\.0+$/, '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Batch names compared without case, punctuation spacing or repeated spaces. */
export function normalizeBatchName(input: unknown): string {
  return String(input ?? '').toLowerCase().replace(/[\s_]+/g, ' ').replace(/\s*([-–—|:/])\s*/g, '$1').trim();
}

/** Rupee amounts as Classplus prints them ("₹ 4,500", "4500.00", "Rs. 4500"); null if not a positive amount. */
export function parseAmount(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) && input > 0 ? Math.round(input * 100) / 100 : null;
  if (typeof input !== 'string') return null;
  // Currency words and symbols (including a "₹" garbled by a wrong text encoding) are dropped; a minus sign is kept
  // so that a negative amount is refused rather than read as positive.
  const cleaned = input.replace(/rs\.?|inr|,|\s/gi, '').replace(/^[^\d.-]+/, '');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 ? Math.round(value * 100) / 100 : null;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

/**
 * Dates as Classplus exports show them, read as Indian dates (day before month): "05/12/2026", "05-12-2026",
 * "5 Dec 2026", "05 Dec, 2026", "2026-12-05", an Excel serial day number, or a Date. Returned as midnight IST
 * (18:30 UTC the day before), so the calendar date is the one the teacher saw. Null if it cannot be read
 * unambiguously.
 */
export function parseIndianDate(input: unknown): Date | null {
  if (input === null || input === undefined || input === '') return null;
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : istMidnight(input.getFullYear(), input.getMonth(), input.getDate());
  if (typeof input === 'number') {
    if (input < 20000 || input > 80000) return null; // Excel serial days, roughly 1954–2119
    const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(input) * 86400000);
    return istMidnight(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  }
  const text = String(input).trim().replace(/,/g, ' ').replace(/\s+/g, ' ');
  let m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/);
  if (m) return istMidnight(+m[1], +m[2] - 1, +m[3]);
  m = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?: .*)?$/);
  if (m) return istMidnight(fullYear(+m[3]), +m[2] - 1, +m[1]);
  m = text.match(/^(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]{3,9}) (\d{2,4})(?: .*)?$/);
  if (m && MONTHS[m[2].slice(0, 4).toLowerCase()] !== undefined) return istMidnight(fullYear(+m[3]), MONTHS[m[2].slice(0, 4).toLowerCase()], +m[1]);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()] !== undefined) return istMidnight(fullYear(+m[3]), MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
  m = text.match(/^([A-Za-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)? (\d{2,4})(?: .*)?$/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()] !== undefined) return istMidnight(fullYear(+m[3]), MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
  return null;
}

function fullYear(y: number): number {
  return y < 100 ? 2000 + y : y;
}

function istMidnight(year: number, month: number, day: number): Date | null {
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month, day) - 330 * 60000);
  const check = new Date(date.getTime() + 330 * 60000);
  return check.getUTCDate() === day && check.getUTCMonth() === month ? date : null;
}

export type StatusResult = { status: MathswizFeeStatus } | { status: null; reason: string };

/** Maps a Classplus fee status onto Mathswiz's, using the due date to tell an overdue fee from an upcoming one. */
export function mapStatus(raw: unknown, dueDate: Date | null, paidDate: Date | null, now: Date): StatusResult {
  const s = String(raw ?? '').toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return paidDate ? { status: 'PAID' } : { status: null, reason: 'no status in Classplus' };
  if (/partial|part paid|partly/.test(s)) return { status: null, reason: `partly paid ("${raw}"): split it by hand` };
  if (/refund|cancel|void|waive|reject|fail/.test(s)) return { status: null, reason: `"${raw}" is not a fee to carry over as-is` };
  if (/^(paid|fully paid|success|successful|completed?|received|collected|settled)$/.test(s)) return { status: 'PAID' };
  if (/overdue|late|defaulter|missed/.test(s)) return { status: 'UNPAID' };
  if (/^(due|pending|unpaid|not paid|outstanding|due today)$/.test(s)) {
    return { status: dueDate && dueDate.getTime() < startOfIstDay(now).getTime() ? 'UNPAID' : 'UPCOMING' };
  }
  if (/upcoming|scheduled|future|not due/.test(s)) return { status: 'UPCOMING' };
  return { status: null, reason: `unknown Classplus status "${raw}"` };
}

function startOfIstDay(now: Date): Date {
  const ist = new Date(now.getTime() + 330 * 60000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60000);
}

/** Classplus's payment-mode wording mapped onto what the Mathswiz ledger shows; UPI when nothing is said. */
export function mapPaymentMode(raw: unknown, hasReference: boolean): string | null {
  const s = String(raw ?? '').toLowerCase();
  if (/upi|gpay|google pay|phonepe|paytm|bhim/.test(s)) return 'UPI';
  if (/cash/.test(s)) return 'Cash';
  if (/neft|imps|rtgs|bank|transfer/.test(s)) return 'Bank Transfer';
  if (/cheque|check/.test(s)) return 'Cheque';
  if (/card|online|gateway|razorpay|cashfree/.test(s)) return 'Online';
  if (/^others?$/.test(s.trim())) return 'Other';
  if (s.trim()) return String(raw).trim();
  return hasReference ? 'UPI' : null;
}

/**
 * The import key for a Classplus fee: Classplus's own id when the export has one, else the student, batch,
 * installment label, due date and amount. It deliberately leaves out the status, paid date and reference, which change
 * when a fee gets paid, so a later export of the same fee maps onto the record the first run made.
 */
export function importKey(row: { sourceId?: string | null; mobile: string; batchKey: string; label: string; dueDate: Date | null; amount: number }): string {
  if (row.sourceId && String(row.sourceId).trim()) return `id:${String(row.sourceId).trim()}`;
  const basis = [row.mobile, row.batchKey, row.label.toLowerCase().trim(), row.dueDate ? row.dueDate.toISOString().slice(0, 10) : '-', row.amount.toFixed(2)].join('|');
  return `h:${createHash('sha256').update(basis).digest('hex').slice(0, 24)}`;
}

export type MappedFee = {
  rowNumber: number;
  key: string;
  mobile: string;
  studentName: string;
  batchName: string;
  batchKey: string;
  amount: number;
  description: string;
  dueDate: Date | null;
  paidAt: Date | null;
  status: MathswizFeeStatus;
  transactionId: string | null;
  paymentMode: string | null;
  classplusStatus: string;
};

export type RowProblem = { rowNumber: number; studentName: string; mobile: string; batchName: string; reason: string };

/**
 * Turns one Classplus row into a fee ready to match, or says why it can't be imported. Student and batch matching
 * against the database happens in the script; this only checks the row itself.
 */
export function mapRow(row: ClassplusFeeRow, now: Date): { fee: MappedFee } | { problem: RowProblem } | { skip: 'test-account' } {
  const mobile = normalizeMobile(row.mobile);
  const studentName = String(row.studentName ?? '').trim();
  const batchName = String(row.batchName ?? '').trim();
  const problem = (reason: string) => ({ problem: { rowNumber: row.rowNumber, studentName, mobile: mobile ?? String(row.mobile ?? ''), batchName, reason } });

  if (!mobile) return problem(`no usable mobile number ("${row.mobile ?? ''}")`);
  if (TEST_ACCOUNT_MOBILE.test(mobile)) return { skip: 'test-account' };
  if (!batchName) return problem('no batch or course name');
  const amount = parseAmount(row.amount);
  if (amount === null) return problem(`no usable amount ("${row.amount ?? ''}")`);

  const dueDate = parseIndianDate(row.dueDate);
  if (row.dueDate && !dueDate) return problem(`due date "${String(row.dueDate)}" could not be read`);
  const paidAt = parseIndianDate(row.paidDate);
  if (row.paidDate && !paidAt) return problem(`paid date "${String(row.paidDate)}" could not be read`);

  const mapped = mapStatus(row.status, dueDate, paidAt, now);
  if (mapped.status === null) return problem(mapped.reason);
  if (mapped.status === 'PAID' && !paidAt && !dueDate) return problem('paid, but Classplus gives neither a paid date nor a due date');

  const rawRef = row.reference ? String(row.reference).trim() : '';
  const transactionId = rawRef ? normalizeUpiReference(rawRef) ?? rawRef.slice(0, 64) : null;
  const label = String(row.label ?? '').trim();
  const batchKey = normalizeBatchName(batchName);

  return {
    fee: {
      rowNumber: row.rowNumber,
      key: importKey({ sourceId: row.sourceId, mobile, batchKey, label, dueDate, amount }),
      mobile,
      studentName,
      batchName,
      batchKey,
      amount,
      description: label || 'Fee (from Classplus)',
      dueDate,
      // A paid fee with no paid date keeps its due date as the best record of when it was settled.
      paidAt: mapped.status === 'PAID' ? paidAt ?? dueDate : null,
      status: mapped.status,
      transactionId: mapped.status === 'PAID' || transactionId ? transactionId : null,
      paymentMode: mapped.status === 'PAID' ? mapPaymentMode(row.paymentMode, Boolean(transactionId)) : null,
      classplusStatus: String(row.status ?? '').trim(),
    },
  };
}

/** Rows that map to the same import key in one file: Classplus listing the same fee twice. The first one wins. */
export function findDuplicateKeys(fees: MappedFee[]): Map<string, number[]> {
  const seen = new Map<string, number[]>();
  for (const fee of fees) seen.set(fee.key, [...(seen.get(fee.key) ?? []), fee.rowNumber]);
  return new Map([...seen].filter(([, rows]) => rows.length > 1));
}

/** Tag stored in PaymentRecord.recordedBy so the import can find (only) its own records again. */
export function importTag(key: string): string {
  return `${IMPORT_TAG_PREFIX}${key}`;
}

export type ExistingRecord = { id: string; amount: number; dueDate: Date | null; status: string; recordedBy: string | null };

/**
 * What the import should do with one fee, given the student's existing records in that enrollment:
 *   create   nothing matches
 *   update   the import made this record before and something changed (only status, dates, reference, mode, amount)
 *   same     the import made this record before and nothing changed
 *   conflict a record the import did NOT make has the same amount and due date: probably the teacher already entered
 *            this fee in Mathswiz by hand. Left alone and listed; never overwritten
 */
export function planFee(fee: MappedFee, existing: ExistingRecord[]):
  | { action: 'create' }
  | { action: 'update'; id: string; changes: string[] }
  | { action: 'same'; id: string }
  | { action: 'conflict'; id: string; status: string } {
  const tag = importTag(fee.key);
  const own = existing.find((r) => r.recordedBy === tag);
  if (own) {
    const full = own as ExistingRecord & Partial<{ paidAt: Date | null; transactionId: string | null; paymentMode: string | null; description: string }>;
    const changes: string[] = [];
    if (own.status !== fee.status) changes.push(`status ${own.status} → ${fee.status}`);
    if (Math.abs(own.amount - fee.amount) > 0.001) changes.push(`amount ${own.amount} → ${fee.amount}`);
    if (sameDay(own.dueDate, fee.dueDate) === false) changes.push('due date');
    if ('paidAt' in full && sameDay(full.paidAt ?? null, fee.paidAt) === false) changes.push('paid date');
    if ('transactionId' in full && (full.transactionId ?? null) !== fee.transactionId) changes.push('reference');
    if ('paymentMode' in full && (full.paymentMode ?? null) !== fee.paymentMode) changes.push('payment mode');
    if ('description' in full && full.description !== fee.description) changes.push('description');
    return changes.length ? { action: 'update', id: own.id, changes } : { action: 'same', id: own.id };
  }
  const manual = existing.find(
    (r) => !r.recordedBy?.startsWith(IMPORT_TAG_PREFIX) && Math.abs(r.amount - fee.amount) < 0.001 && sameDay(r.dueDate, fee.dueDate) !== false,
  );
  if (manual) return { action: 'conflict', id: manual.id, status: manual.status };
  return { action: 'create' };
}

/** true/false when both dates are present, true when both are absent, false when only one is. */
function sameDay(a: Date | null, b: Date | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return Math.abs(a.getTime() - b.getTime()) < 36 * 3600000 && istDay(a) === istDay(b);
}

function istDay(d: Date): string {
  return new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
}

/** The Indian academic year (April to March) a date falls in, as [startYear, endYear]. */
export function academicYear(date: Date): [number, number] {
  const ist = new Date(date.getTime() + 330 * 60000);
  const start = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  return [start, start + 1];
}

/**
 * Classplus fees name a course ("XI Mathematics", "XII Maths"), not a batch. This picks the student's Mathswiz batch
 * for that class: the one enrolled batch whose name starts with the class ("XI" never matches "XII"). With more than
 * one, the batch named for the fee's academic year ("2025-26" or "25-26") wins. Otherwise it says why it can't choose.
 */
export function pickEnrolledBatch<B extends { id: string; name: string }>(
  classPrefix: string,
  dueDate: Date | null,
  enrolled: B[],
): { batch: B } | { reason: string } {
  const prefix = classPrefix.trim().toLowerCase();
  const sameClass = enrolled.filter((b) => b.name.trim().toLowerCase().split(/[\s(]+/)[0] === prefix);
  if (sameClass.length === 1) return { batch: sameClass[0] };
  const theirs = enrolled.map((b) => b.name).join(', ') || 'none';
  if (sameClass.length === 0) return { reason: `student has no Mathswiz ${classPrefix.trim()} batch (enrolled in: ${theirs})` };
  if (dueDate) {
    const [start, end] = academicYear(dueDate);
    const pattern = new RegExp(`(${start}|${String(start).slice(2)})\\s*[-–/]\\s*(${end}|${String(end).slice(2)})(?!\\d)`);
    const forYear = sameClass.filter((b) => pattern.test(b.name));
    if (forYear.length === 1) return { batch: forYear[0] };
  }
  return { reason: `student is in more than one Mathswiz ${classPrefix.trim()} batch (${sameClass.map((b) => b.name).join(', ')}) and the due date doesn't decide` };
}

/** Counts by Mathswiz status, for checking the import against Classplus's own totals. */
export function countByStatus<T extends { status: string }>(items: T[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.status] = (counts[item.status] ?? 0) + 1;
  return counts;
}
