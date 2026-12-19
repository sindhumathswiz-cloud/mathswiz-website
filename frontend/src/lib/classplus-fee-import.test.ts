import { describe, expect, it } from 'vitest';
import {
  academicYear,
  pickEnrolledBatch,
  countByStatus,
  findDuplicateKeys,
  importKey,
  importTag,
  mapPaymentMode,
  mapRow,
  mapStatus,
  normalizeBatchName,
  normalizeMobile,
  parseAmount,
  parseIndianDate,
  planFee,
  type MappedFee,
} from './classplus-fee-import';

// 19 Dec 2026, 18:00 IST
const NOW = new Date('2026-12-19T12:30:00Z');
const ist = (iso: string) => new Date(`${iso}T00:00:00+05:30`);

describe('normalizeMobile', () => {
  it.each([
    ['9876543210', '9876543210'],
    ['+91 98765 43210', '9876543210'],
    ['919876543210', '9876543210'],
    ['09876543210', '9876543210'],
    ['98765-43210', '9876543210'],
    [9876543210, '9876543210'],
    ['9876543210.0', '9876543210'],
  ])('reads %s', (input, expected) => expect(normalizeMobile(input)).toBe(expected));

  it.each([['12345'], ['5876543210'], [''], [null], ['98765432101']])('refuses %s', (input) => expect(normalizeMobile(input)).toBeNull());
});

describe('parseAmount', () => {
  it.each([
    ['₹ 4,500', 4500],
    ['Rs. 4500.50', 4500.5],
    ['INR 12,000', 12000],
    [3000, 3000],
    ['â‚¹4,500', 4500], // "₹4,500" read with the wrong text encoding
  ])('reads %s', (input, expected) => expect(parseAmount(input)).toBe(expected));

  it.each([['0'], ['-200'], ['abc'], [null], [Number.NaN]])('refuses %s', (input) => expect(parseAmount(input)).toBeNull());
});

describe('parseIndianDate', () => {
  it.each([
    ['05/12/2026', '2026-12-05'],
    ['5-12-2026', '2026-12-05'],
    ['05.12.26', '2026-12-05'],
    ['5 Dec 2026', '2026-12-05'],
    ['05 Dec, 2026', '2026-12-05'],
    ['5th December 2026', '2026-12-05'],
    ['Dec 5, 2026', '2026-12-05'],
    ['2026-12-05', '2026-12-05'],
    ['05/12/2026 10:42 AM', '2026-12-05'],
  ])('reads %s as an Indian date', (input, day) => expect(parseIndianDate(input)).toEqual(ist(day)));

  it('reads an Excel serial day', () => expect(parseIndianDate(46361)).toEqual(ist('2026-12-05')));

  it.each([['31/02/2026'], ['13/13/2026'], ['soon'], [''], [null]])('refuses %s', (input) => expect(parseIndianDate(input)).toBeNull());
});

describe('mapStatus', () => {
  const past = ist('2026-12-01');
  const future = ist('2027-01-05');

  it('maps paid and overdue directly', () => {
    expect(mapStatus('Paid', past, past, NOW)).toEqual({ status: 'PAID' });
    expect(mapStatus('SUCCESS', past, null, NOW)).toEqual({ status: 'PAID' });
    expect(mapStatus('Overdue', future, null, NOW)).toEqual({ status: 'UNPAID' });
  });

  it('uses the due date to split "due" into overdue and upcoming', () => {
    expect(mapStatus('Due', past, null, NOW)).toEqual({ status: 'UNPAID' });
    expect(mapStatus('Pending', future, null, NOW)).toEqual({ status: 'UPCOMING' });
    expect(mapStatus('Due', ist('2026-12-19'), null, NOW)).toEqual({ status: 'UPCOMING' }); // due today is not yet overdue
    expect(mapStatus('Unpaid', null, null, NOW)).toEqual({ status: 'UPCOMING' });
  });

  it('maps upcoming', () => expect(mapStatus('Upcoming', future, null, NOW)).toEqual({ status: 'UPCOMING' }));

  it('does not guess partly paid, refunded, cancelled or unknown statuses', () => {
    for (const raw of ['Partially Paid', 'Refunded', 'Cancelled', 'On hold']) {
      expect(mapStatus(raw, past, null, NOW).status).toBeNull();
    }
  });

  it('treats a missing status with a paid date as paid, and without one as unknown', () => {
    expect(mapStatus('', past, past, NOW)).toEqual({ status: 'PAID' });
    expect(mapStatus(null, past, null, NOW).status).toBeNull();
  });
});

describe('mapPaymentMode', () => {
  it('normalises common wording', () => {
    expect(mapPaymentMode('Google Pay', false)).toBe('UPI');
    expect(mapPaymentMode('CASH', false)).toBe('Cash');
    expect(mapPaymentMode('NEFT', false)).toBe('Bank Transfer');
    expect(mapPaymentMode('', true)).toBe('UPI');
    expect(mapPaymentMode('', false)).toBeNull();
  });
});

describe('normalizeBatchName', () => {
  it('ignores case, spacing and punctuation spacing', () => {
    expect(normalizeBatchName('  Class 10 -  CBSE  ')).toBe(normalizeBatchName('class 10-cbse'));
  });
});

describe('importKey', () => {
  const base = { mobile: '9876543210', batchKey: 'class 10', label: 'Installment 1', dueDate: ist('2026-12-05'), amount: 4500 };

  it("uses Classplus's own id when there is one", () => expect(importKey({ ...base, sourceId: 'CP-77' })).toBe('id:CP-77'));

  it('is stable and differs per fee', () => {
    expect(importKey(base)).toBe(importKey({ ...base }));
    expect(importKey(base)).not.toBe(importKey({ ...base, label: 'Installment 2' }));
    expect(importKey(base)).not.toBe(importKey({ ...base, mobile: '9876543211' }));
  });
});

describe('mapRow', () => {
  const row = {
    rowNumber: 2,
    studentName: 'Asha K',
    mobile: '+91 98765 43210',
    batchName: 'Class 10',
    label: 'Installment 1',
    amount: '₹4,500',
    dueDate: '05/12/2026',
    paidDate: '04/12/2026',
    status: 'Paid',
    reference: '4321 0987 6543',
    paymentMode: 'UPI',
  };

  it('maps a paid installment', () => {
    const result = mapRow(row, NOW);
    expect('fee' in result && result.fee).toMatchObject({
      mobile: '9876543210',
      amount: 4500,
      description: 'Installment 1',
      dueDate: ist('2026-12-05'),
      paidAt: ist('2026-12-04'),
      status: 'PAID',
      transactionId: '432109876543',
      paymentMode: 'UPI',
    });
  });

  it('keeps the same key when the fee later gets paid', () => {
    const unpaid = mapRow({ ...row, status: 'Due', paidDate: '', reference: '' }, NOW);
    const paid = mapRow(row, NOW);
    expect('fee' in unpaid && 'fee' in paid && unpaid.fee.key === paid.fee.key).toBe(true);
    expect('fee' in unpaid && unpaid.fee).toMatchObject({ status: 'UNPAID', paidAt: null, paymentMode: null });
  });

  it('skips test accounts silently', () => expect(mapRow({ ...row, mobile: '9990000003' }, NOW)).toEqual({ skip: 'test-account' }));

  it.each([
    [{ mobile: 'n/a' }, /mobile/],
    [{ batchName: '' }, /batch/],
    [{ amount: '0' }, /amount/],
    [{ dueDate: 'next week' }, /due date/],
    [{ status: 'Partially paid' }, /partly paid/],
  ])('lists a row it cannot import: %o', (change, reason) => {
    const result = mapRow({ ...row, ...change }, NOW);
    expect('problem' in result && result.problem.reason).toMatch(reason);
  });
});

describe('findDuplicateKeys', () => {
  it('finds the same fee listed twice', () => {
    const fees = [{ key: 'a', rowNumber: 2 }, { key: 'b', rowNumber: 3 }, { key: 'a', rowNumber: 9 }] as MappedFee[];
    expect([...findDuplicateKeys(fees)]).toEqual([['a', [2, 9]]]);
  });
});

describe('planFee', () => {
  const mapped = mapRow(
    { rowNumber: 2, studentName: 'Asha', mobile: '9876543210', batchName: 'Class 10', label: 'Inst 1', amount: 4500, dueDate: '05/12/2026', status: 'Due' },
    NOW,
  );
  if (!('fee' in mapped)) throw new Error('fixture did not map');
  const fee = mapped.fee;

  it('creates when nothing matches', () => expect(planFee(fee, [])).toEqual({ action: 'create' }));

  it('updates only its own record when Classplus has moved on', () => {
    const own = { id: 'p1', amount: 4500, dueDate: fee.dueDate, status: 'UPCOMING', recordedBy: importTag(fee.key) };
    expect(planFee(fee, [own])).toEqual({ action: 'update', id: 'p1', changes: ['status UPCOMING → UNPAID'] });
  });

  it('leaves its own unchanged record alone', () => {
    const own = {
      id: 'p1', amount: 4500, dueDate: fee.dueDate, status: 'UNPAID', recordedBy: importTag(fee.key),
      paidAt: null, transactionId: null, paymentMode: null, description: fee.description,
    };
    expect(planFee(fee, [own])).toEqual({ action: 'same', id: 'p1' });
  });

  it('never touches a record the teacher entered, even when it looks like the same fee', () => {
    const manual = { id: 'm1', amount: 4500, dueDate: ist('2026-12-05'), status: 'PAID', recordedBy: 'teacher-id' };
    expect(planFee(fee, [manual])).toEqual({ action: 'conflict', id: 'm1', status: 'PAID' });
  });

  it("does not confuse another import's record or a different fee for its own", () => {
    const other = { id: 'p2', amount: 4500, dueDate: ist('2027-01-05'), status: 'UPCOMING', recordedBy: importTag('h:other') };
    expect(planFee(fee, [other])).toEqual({ action: 'create' });
  });
});

describe('countByStatus', () => {
  it('counts', () => expect(countByStatus([{ status: 'PAID' }, { status: 'PAID' }, { status: 'UNPAID' }])).toEqual({ PAID: 2, UNPAID: 1 }));
});

describe('academicYear', () => {
  it('runs April to March', () => {
    expect(academicYear(ist('2026-03-31'))).toEqual([2025, 2026]);
    expect(academicYear(ist('2026-04-01'))).toEqual([2026, 2027]);
  });
});

describe('pickEnrolledBatch', () => {
  const xiZenith = { id: 'z', name: 'XI Zenith (2025-26)' };
  const xiPanache = { id: 'p', name: 'XI Panache 26-27' };
  const xiiExcel = { id: 'e', name: 'XII Excellence ( 2026-27 )' };
  const xiiBrill = { id: 'b', name: 'XII Brilliance (2025-26)' };

  it("picks the student's one batch for that class, never confusing XI with XII", () => {
    expect(pickEnrolledBatch('XI', ist('2026-10-03'), [xiiExcel, xiZenith])).toEqual({ batch: xiZenith });
    expect(pickEnrolledBatch('XII', ist('2026-10-03'), [xiZenith, xiiExcel])).toEqual({ batch: xiiExcel });
  });

  it('uses the academic year of the due date when the student has two batches of the class', () => {
    expect(pickEnrolledBatch('XII', ist('2025-11-20'), [xiiExcel, xiiBrill])).toEqual({ batch: xiiBrill });
    expect(pickEnrolledBatch('XI', ist('2026-12-01'), [xiZenith, xiPanache])).toEqual({ batch: xiPanache });
  });

  it('says why when it cannot choose', () => {
    expect(pickEnrolledBatch('XII', ist('2026-10-03'), [xiZenith])).toEqual({ reason: expect.stringMatching(/no Mathswiz XII batch.*XI Zenith/) });
    expect(pickEnrolledBatch('XII', ist('2024-10-03'), [xiiExcel, xiiBrill])).toEqual({ reason: expect.stringMatching(/more than one/) });
    expect(pickEnrolledBatch('XI', null, [])).toEqual({ reason: expect.stringMatching(/enrolled in: none/) });
  });
});
