/**
 * Copies fee records exported from Classplus DIY into Mathswiz's fee ledger (PaymentRecord), so each student's fee
 * history and current status show in Mathswiz. The mapping rules live in src/lib/classplus-fee-import.ts.
 *
 *   npx tsx scripts/import-classplus-fees.ts --file="D:/…/classplus-fees.xlsx" [--sheet="Sheet1"]
 *       [--columns=columns.json] [--batch-map=batch-map.json] [--student-map=student-map.json] [--report=report.json]
 *       [--apply --as=<admin or teacher user id>]
 *
 *   (default)    DRY RUN: reads the file and the database, prints what it would create or update and every row it
 *                cannot match. Writes nothing.
 *   --apply      writes the planned creates and updates in one transaction, with one audit-log entry for the run.
 *   --columns    JSON { "<field>": "<header in the export>" } when the headers aren't recognised automatically.
 *                Fields: sourceId, studentName, mobile, batchName, label, amount, dueDate, paidDate, status,
 *                reference, paymentMode.
 *   --batch-map  JSON { "<Classplus batch/course name>": "<Mathswiz batch code, name or id>" } for batches whose names
 *                differ between the two apps. A value "enrolled:XII" means "the student's own Mathswiz XII batch"
 *                (Classplus fees name a course such as "XII Mathematics", not a batch); see pickEnrolledBatch.
 *   --student-map JSON { "<Classplus mobile>": "<Mathswiz user id>" }, the student links a person has confirmed. Needed
 *                because Mathswiz accounts usually carry no mobile number; a mapped mobile is linked only to that user.
 *   --report     where to save the full plan as JSON (default: next to the export, <name>.import-plan.json).
 *
 * Database: frontend/.env.local DATABASE_URL, which is the LIVE database.
 *
 * Safety:
 *   - never deletes anything, and never changes a PaymentRecord the import did not create (those are tagged
 *     recordedBy = "CLASSPLUS:<key>"); a teacher-entered record that looks like the same fee is listed, not touched
 *   - never creates students, batches or enrollments, sends no notifications, and does not suspend or reinstate anyone
 *   - safe to run again: an already-imported fee is updated in place (or left alone when unchanged)
 *   - test accounts (999000000x) are skipped
 */
import { config } from 'dotenv';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';

import type PrismaClientInstance from '../src/lib/prisma';
import {
  countByStatus,
  findDuplicateKeys,
  importTag,
  IMPORT_TAG_PREFIX,
  mapRow,
  normalizeBatchName,
  normalizeMobile,
  pickEnrolledBatch,
  planFee,
  type ClassplusFeeRow,
  type MappedFee,
  type RowProblem,
} from '../src/lib/classplus-fee-import';

// The Prisma client reads DATABASE_URL when its module loads, and imports run before this file's own code, so the
// environment is loaded here and the client imported afterwards, in main().
config({ path: path.resolve(__dirname, '..', '.env.local') });
let prisma: typeof PrismaClientInstance;
const ENROLLED_PREFIX = 'enrolled:';
let STUDENT_MAP: Record<string, string> = {};

const args = process.argv.slice(2);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const FILE = value('file');
const SHEET = value('sheet');
const APPLY = args.includes('--apply');
const ACTOR = value('as');

type Field = Exclude<keyof ClassplusFeeRow, 'rowNumber'>;

/** Header wording Classplus (and hand-made sheets) use for each field, compared without case or punctuation. */
const HEADER_ALIASES: Record<Field, string[]> = {
  sourceId: ['installment id', 'fee id', 'transaction id', 'payment id', 'invoice id', 'receipt no', 'receipt number', 'id'],
  studentName: ['student name', 'name', 'student', 'full name'],
  mobile: ['mobile', 'mobile number', 'mobile no', 'phone', 'phone number', 'contact', 'contact number', 'student mobile'],
  batchName: ['batch', 'batch name', 'course', 'course name', 'class', 'fee structure'],
  label: ['installment', 'installment name', 'installment no', 'fee name', 'fee type', 'description', 'title', 'particulars'],
  amount: ['amount', 'installment amount', 'fee amount', 'total amount', 'amount rs', 'amount inr', 'net amount'],
  dueDate: ['due date', 'due on', 'installment date', 'due'],
  paidDate: ['paid date', 'paid on', 'payment date', 'date of payment', 'received on', 'collected on', 'transaction date'],
  status: ['status', 'payment status', 'fee status', 'installment status'],
  reference: ['utr', 'utr number', 'upi reference', 'reference', 'reference no', 'reference number', 'upi transaction id', 'bank reference', 'txn id'],
  paymentMode: ['payment mode', 'mode', 'mode of payment', 'payment method', 'method'],
};

const squash = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function resolveColumns(headers: string[], overrides: Partial<Record<Field, string>>): Partial<Record<Field, string>> {
  const resolved: Partial<Record<Field, string>> = {};
  const taken = new Set<string>();
  for (const [field, header] of Object.entries(overrides) as [Field, string][]) {
    const match = headers.find((h) => squash(h) === squash(header));
    if (!match) throw new Error(`--columns names "${header}" for ${field}, but the export has no such column. Columns: ${headers.join(', ')}`);
    resolved[field] = match;
    taken.add(match);
  }
  for (const field of Object.keys(HEADER_ALIASES) as Field[]) {
    if (resolved[field]) continue;
    for (const alias of HEADER_ALIASES[field]) {
      const match = headers.find((h) => !taken.has(h) && squash(h) === alias);
      if (match) {
        resolved[field] = match;
        taken.add(match);
        break;
      }
    }
  }
  return resolved;
}

function readRows(file: string): { rows: ClassplusFeeRow[]; columns: Partial<Record<Field, string>>; headers: string[] } {
  // A CSV is read as UTF-8 text (as a buffer, the library would read it as Latin-1 and garble "₹" and names).
  const workbook = /\.(csv|tsv|txt)$/i.test(file)
    ? XLSX.read(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''), { type: 'string', raw: true })
    : XLSX.read(readFileSync(file), { type: 'buffer', cellDates: false });
  const sheetName = SHEET ?? workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`No sheet "${sheetName}". Sheets: ${workbook.SheetNames.join(', ')}`);
  // Formatted text, as the teacher sees it in Classplus (keeps mobile numbers and references as written).
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
  const headers = records.length ? Object.keys(records[0]) : [];
  const overrides = value('columns') ? JSON.parse(readFileSync(value('columns')!, 'utf8').replace(/^\uFEFF/, '')) : {};
  const columns = resolveColumns(headers, overrides);
  const missing = (['mobile', 'batchName', 'amount', 'status'] as Field[]).filter((f) => !columns[f]);
  if (missing.length) {
    throw new Error(
      `Could not find columns for: ${missing.join(', ')}.\nColumns in the export: ${headers.join(' | ')}\n` +
        'Pass --columns=<file.json> mapping each field to its header.',
    );
  }
  const rows = records.map((record, i) => {
    const row: ClassplusFeeRow = { rowNumber: i + 2 }; // +1 for the header, +1 for 1-based rows
    for (const [field, header] of Object.entries(columns) as [Field, string][]) {
      (row as Record<string, unknown>)[field] = record[header] === '' ? null : record[header];
    }
    return row;
  });
  return { rows, columns, headers };
}

type PlannedCreate = { fee: MappedFee; enrollmentId: string; studentId: string; batchId: string };
type PlannedUpdate = PlannedCreate & { id: string; changes: string[] };

async function main() {
  prisma = (await import('../src/lib/prisma')).default;
  if (!FILE || !existsSync(FILE)) {
    console.error('Usage: npx tsx scripts/import-classplus-fees.ts --file=<export.xlsx|.csv> [--sheet=] [--columns=] [--batch-map=] [--report=] [--apply --as=<user id>]');
    process.exit(1);
  }
  const now = new Date();
  const fileHash = createHash('sha256').update(readFileSync(FILE)).digest('hex');
  const { rows, columns, headers } = readRows(FILE);
  const batchMap: Record<string, string> = value('batch-map') ? JSON.parse(readFileSync(value('batch-map')!, 'utf8').replace(/^\uFEFF/, '')) : {};
  STUDENT_MAP = value('student-map') ? JSON.parse(readFileSync(value('student-map')!, 'utf8').replace(/^\uFEFF/, '')) : {};

  console.log(`\n${APPLY ? 'APPLY' : 'DRY RUN'}: ${path.basename(FILE)} (${rows.length} rows, sha256 ${fileHash.slice(0, 12)})`);
  console.log('Columns used:', Object.entries(columns).map(([f, h]) => `${f}="${h}"`).join(', '));
  const unused = headers.filter((h) => !Object.values(columns).includes(h));
  if (unused.length) console.log('Columns not used:', unused.join(', '));

  // 1. Each row on its own.
  const fees: MappedFee[] = [];
  const problems: RowProblem[] = [];
  let testAccountRows = 0;
  const classplusStatusCounts: Record<string, number> = {};
  for (const row of rows) {
    const label = String(row.status ?? '').trim() || '(blank)';
    classplusStatusCounts[label] = (classplusStatusCounts[label] ?? 0) + 1;
    const result = mapRow(row, now);
    if ('skip' in result) testAccountRows++;
    else if ('problem' in result) problems.push(result.problem);
    else fees.push(result.fee);
  }
  const duplicates = findDuplicateKeys(fees);
  const seenKeys = new Set<string>();
  const uniqueFees = fees.filter((fee) => {
    if (seenKeys.has(fee.key)) {
      problems.push({ rowNumber: fee.rowNumber, studentName: fee.studentName, mobile: fee.mobile, batchName: fee.batchName, reason: `same fee as row ${duplicates.get(fee.key)![0]} (listed twice in Classplus)` });
      return false;
    }
    seenKeys.add(fee.key);
    return true;
  });

  // 2. Students: by the confirmed --student-map where one is given, otherwise by the mobile number on the account.
  const mobiles = [...new Set(uniqueFees.map((f) => f.mobile))];
  const studentMap = new Map<string, string>();
  for (const [mobile, userId] of Object.entries(STUDENT_MAP)) {
    const normalized = normalizeMobile(mobile);
    if (!normalized) throw new Error(`--student-map: "${mobile}" is not a mobile number`);
    studentMap.set(normalized, userId);
  }
  const select = { id: true, role: true, firstName: true, lastName: true, mobileNumber: true, phone: true } as const;
  const users = await prisma.user.findMany({
    where: { OR: [{ mobileNumber: { in: mobiles } }, { phone: { in: mobiles } }] },
    select,
  });
  const mappedUsers = await prisma.user.findMany({ where: { id: { in: [...new Set(studentMap.values())] } }, select });
  const missingIds = [...new Set(studentMap.values())].filter((id) => !mappedUsers.some((u) => u.id === id));
  if (missingIds.length) throw new Error(`--student-map names users that do not exist: ${missingIds.join(', ')}`);
  const studentsByMobile = new Map<string, typeof users>();
  for (const user of users) {
    for (const mobile of new Set([user.mobileNumber, user.phone].filter(Boolean) as string[])) {
      if (!mobiles.includes(mobile) || studentMap.has(mobile)) continue;
      studentsByMobile.set(mobile, [...(studentsByMobile.get(mobile) ?? []), user]);
    }
  }
  for (const [mobile, userId] of studentMap) studentsByMobile.set(mobile, mappedUsers.filter((u) => u.id === userId));

  // 3. Batches, by explicit map, then by name or code.
  const batches = await prisma.batch.findMany({ select: { id: true, name: true, code: true } });
  const mapKeys = new Map(Object.entries(batchMap).map(([cp, ms]) => [normalizeBatchName(cp), ms]));
  const findBatch = (fee: MappedFee) => {
    const target = mapKeys.get(fee.batchKey);
    if (target) return batches.find((b) => b.id === target || b.code.toLowerCase() === target.toLowerCase() || normalizeBatchName(b.name) === normalizeBatchName(target)) ?? null;
    return batches.find((b) => normalizeBatchName(b.name) === fee.batchKey || b.code.toLowerCase() === fee.batchKey) ?? null;
  };

  const studentIds = [...new Set([...users, ...mappedUsers].filter((u) => u.role === 'STUDENT').map((u) => u.id))];
  const enrollments = await prisma.batchEnrollment.findMany({
    where: { studentId: { in: studentIds } },
    select: { id: true, batchId: true, studentId: true, status: true, payments: { select: { id: true, amount: true, dueDate: true, status: true, recordedBy: true, paidAt: true, transactionId: true, paymentMode: true, description: true } } },
  });

  // 4. Plan.
  const creates: PlannedCreate[] = [];
  const updates: PlannedUpdate[] = [];
  const unchanged: { fee: MappedFee; id: string }[] = [];
  const conflicts: { fee: MappedFee; existingId: string; existingStatus: string }[] = [];
  const unmatchedBatchNames = new Map<string, number>();
  for (const fee of uniqueFees) {
    const unmatched = (reason: string) => problems.push({ rowNumber: fee.rowNumber, studentName: fee.studentName, mobile: fee.mobile, batchName: fee.batchName, reason });
    const candidates = (studentsByMobile.get(fee.mobile) ?? []).filter((u) => u.role === 'STUDENT');
    if (candidates.length === 0) {
      const other = studentsByMobile.get(fee.mobile)?.[0];
      unmatched(other ? `mobile belongs to a ${other.role} account in Mathswiz, not a student` : 'no Mathswiz student with this mobile number (and not in --student-map)');
      continue;
    }
    if (candidates.length > 1) {
      unmatched(`${candidates.length} Mathswiz students share this mobile number`);
      continue;
    }
    const student = candidates[0];
    const target = mapKeys.get(fee.batchKey);
    let batch: (typeof batches)[number] | null;
    if (target?.startsWith(ENROLLED_PREFIX)) {
      // "enrolled:XII": the student's own Mathswiz batch for that class (Classplus fees name a course, not a batch).
      const enrolled = enrollments.filter((e) => e.studentId === student.id).map((e) => batches.find((b) => b.id === e.batchId)!).filter(Boolean);
      const picked = pickEnrolledBatch(target.slice(ENROLLED_PREFIX.length), fee.dueDate, enrolled);
      if ('reason' in picked) {
        unmatched(picked.reason);
        continue;
      }
      batch = picked.batch;
    } else {
      batch = findBatch(fee);
    }
    if (!batch) {
      unmatchedBatchNames.set(fee.batchName, (unmatchedBatchNames.get(fee.batchName) ?? 0) + 1);
      unmatched(`no Mathswiz batch matches "${fee.batchName}"`);
      continue;
    }
    const enrollment = enrollments.find((e) => e.studentId === student.id && e.batchId === batch.id);
    if (!enrollment) {
      const theirs = enrollments.filter((e) => e.studentId === student.id).map((e) => batches.find((b) => b.id === e.batchId)?.name).filter(Boolean);
      unmatched(`student is not enrolled in Mathswiz batch "${batch.name}"${theirs.length ? ` (enrolled in: ${theirs.join(', ')})` : ' (no Mathswiz enrollments)'}`);
      continue;
    }
    const base = { fee, enrollmentId: enrollment.id, studentId: student.id, batchId: batch.id };
    const plan = planFee(fee, enrollment.payments);
    if (plan.action === 'create') creates.push(base);
    else if (plan.action === 'update') updates.push({ ...base, id: plan.id, changes: plan.changes });
    else if (plan.action === 'same') unchanged.push({ fee, id: plan.id });
    else conflicts.push({ fee, existingId: plan.id, existingStatus: plan.status });
  }

  // 5. Report.
  const importable = [...creates, ...updates].map((p) => p.fee).concat(unchanged.map((u) => u.fee));
  const summary = {
    file: path.basename(FILE),
    fileSha256: fileHash,
    rows: rows.length,
    testAccountRowsSkipped: testAccountRows,
    classplusStatusCounts,
    toCreate: creates.length,
    toUpdate: updates.length,
    alreadyImportedUnchanged: unchanged.length,
    matchingTeacherEnteredRecord: conflicts.length,
    cannotImport: problems.length,
    importedStatusCounts: countByStatus(importable),
    toCreateStatusCounts: countByStatus(creates.map((c) => c.fee)),
    studentsCovered: new Set([...creates, ...updates].map((p) => p.studentId)).size,
  };
  console.log('\nSummary', JSON.stringify(summary, null, 2));
  if (unmatchedBatchNames.size) {
    console.log('\nClassplus batch names with no Mathswiz batch (add them to --batch-map):');
    for (const [name, count] of unmatchedBatchNames) console.log(`  "${name}"  (${count} rows)`);
    console.log('Mathswiz batches:', batches.map((b) => `${b.name} [${b.code}]`).join('; '));
  }
  if (problems.length) {
    console.log(`\nRows that cannot be imported (${problems.length}):`);
    for (const p of [...problems].sort((a, b) => a.rowNumber - b.rowNumber)) {
      console.log(`  row ${p.rowNumber}: ${p.studentName || '?'} (${p.mobile || 'no mobile'}), ${p.batchName || 'no batch'}: ${p.reason}`);
    }
  }
  if (conflicts.length) {
    console.log(`\nLeft alone: a teacher-entered Mathswiz record already has the same amount and due date (${conflicts.length}):`);
    for (const c of conflicts) console.log(`  row ${c.fee.rowNumber}: ${c.fee.studentName}, ₹${c.fee.amount}, Classplus ${c.fee.status} vs Mathswiz ${c.existingStatus} (record ${c.existingId})`);
  }
  if (updates.length) {
    console.log(`\nWould update records an earlier import made (${updates.length}):`);
    for (const u of updates) console.log(`  row ${u.fee.rowNumber}: ${u.fee.studentName}, ${u.fee.description}: ${u.changes.join(', ')}`);
  }

  const reportPath = value('report') ?? FILE.replace(/\.[^.]+$/, '') + '.import-plan.json';
  writeFileSync(
    reportPath,
    JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', at: now.toISOString(), summary, creates: creates.map(strip), updates: updates.map((u) => ({ ...strip(u), id: u.id, changes: u.changes })), conflicts, problems }, null, 2),
  );
  console.log(`\nFull plan saved to ${reportPath}`);

  if (!APPLY) {
    console.log('\nDry run: nothing was written. Re-run with --apply --as=<user id> to write.');
    return;
  }

  // 6. Apply.
  if (!ACTOR) throw new Error('--apply needs --as=<admin or teacher user id> for the audit log.');
  const actor = await prisma.user.findUnique({ where: { id: ACTOR }, select: { id: true, role: true } });
  if (!actor || (actor.role !== 'ADMIN' && actor.role !== 'TEACHER')) throw new Error(`--as must be an admin or teacher account (got ${actor?.role ?? 'nobody'}).`);
  if (creates.length + updates.length === 0) {
    console.log('\nNothing to write.');
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const createdIds: string[] = [];
    for (const c of creates) {
      const record = await tx.paymentRecord.create({ data: { ...recordData(c.fee), enrollmentId: c.enrollmentId, recordedBy: importTag(c.fee.key) }, select: { id: true } });
      createdIds.push(record.id);
    }
    for (const u of updates) {
      // Only a record this import made: the tag is part of the filter, so a teacher's record can never be hit.
      const { count } = await tx.paymentRecord.updateMany({ where: { id: u.id, recordedBy: { startsWith: IMPORT_TAG_PREFIX } }, data: recordData(u.fee) });
      if (count !== 1) throw new Error(`Record ${u.id} is no longer an imported record; stopping without writing anything.`);
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorRole: actor.role,
        action: 'CLASSPLUS_FEES_IMPORTED',
        entityType: 'PaymentRecord',
        metadata: { ...summary, createdIds, updatedIds: updates.map((u) => u.id) },
      },
    });
    return { created: createdIds.length, updated: updates.length };
  }, { timeout: 120000 });

  console.log(`\nWritten: ${result.created} created, ${result.updated} updated. One audit-log entry (CLASSPLUS_FEES_IMPORTED).`);
  const totals = await prisma.paymentRecord.groupBy({ by: ['status'], where: { recordedBy: { startsWith: IMPORT_TAG_PREFIX } }, _count: true });
  console.log('All imported records now in Mathswiz, by status:', Object.fromEntries(totals.map((t) => [t.status, t._count])));
}

function recordData(fee: MappedFee) {
  return {
    amount: fee.amount,
    description: fee.description,
    dueDate: fee.dueDate,
    status: fee.status,
    paidAt: fee.paidAt,
    transactionId: fee.transactionId,
    paymentMode: fee.paymentMode,
  };
}

function strip(p: PlannedCreate) {
  return { row: p.fee.rowNumber, student: p.fee.studentName, mobile: p.fee.mobile, batch: p.fee.batchName, enrollmentId: p.enrollmentId, ...recordData(p.fee), classplusStatus: p.fee.classplusStatus };
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma?.$disconnect());
