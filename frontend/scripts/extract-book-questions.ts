/**
 * Extracts a book's questions from the command line, on the STAGING database. It does the same work as the admin
 * screen's "Extract questions" (lib/extract-questions-batch.ts), but without a browser tab that has to stay open for
 * the hours a long book takes.
 *
 *   npx tsx scripts/extract-book-questions.ts --book=<bookId> [options]
 *
 *   --read-from-images  read each page from its rendered image (Mathpix, about $0.002 a page) instead of the PDF's own
 *                       text layer. For books whose text layer is damaged: a font that drops maths symbols, or two
 *                       columns run together. Kept on the book's run, so the admin screen reads the same way afterwards.
 *   --reread            also read pages that were already extracted (otherwise only the pages not done yet)
 *   --supersede-drafts  first archive the book's unreviewed DRAFT questions in the page window. They were made from the
 *                       old read; they are tagged so the new read saves its cleaner copies instead of treating them as
 *                       duplicates. Approved and reported questions are never touched, and nothing is deleted.
 *   --from=N --to=N     the page window (default: the whole book)
 *   --as=<userId>       the admin the questions are recorded against (default: the admin who uploaded the book)
 *   --paper="JEE Main|2025|22 Jan Shift 1"
 *                       the upload is an official paper: file every question in the past-paper bank under that exam,
 *                       year and sitting (exam: CBSE, JEE Main, JEE Advanced, NDA or CUET; the sitting may be left out)
 *
 * Safe to stop and start again: pages already done are skipped unless --reread, so run it again with --from set to
 * the page it reached. Each batch's result is printed as it finishes.
 */
import { parse } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readDatabaseUrls } from '../e2e/test-database';
import { problemsWithTestDatabase } from '../src/lib/test-database-guard';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const BOOK_ID = value('book');
const READ_FROM_IMAGES = flag('read-from-images');
const REREAD = flag('reread');
const SUPERSEDE = flag('supersede-drafts');
const ACTOR = value('as');
const PAPER = value('paper')?.split('|').map((p) => p.trim());
const PAST_PAPER = PAPER ? { exam: PAPER[0], year: Number(PAPER[1]), session: PAPER[2] || null } : null;
const FROM = value('from') ? Number(value('from')) : 1;
const TO_ARG = value('to') ? Number(value('to')) : null;
const BATCH_SIZE = 5;
// Test accounts' content never publishes to live (lib/content-sync/exclusions), so extracting as one would be wasted.
const TEST_ACCOUNT_MOBILE = /^999000000\d$/;

function stamp() {
  return new Date().toLocaleTimeString('en-IN', { hour12: false });
}

async function main() {
  if (!BOOK_ID) {
    console.error('Usage: npx tsx scripts/extract-book-questions.ts --book=<bookId> [--read-from-images] [--reread] [--supersede-drafts] [--from=N] [--to=N]');
    process.exit(1);
  }

  // Provider keys (Gemini, Mathpix, ...) come from .env.local, but never its DATABASE_URL: that is the live database.
  const localEnvPath = path.resolve(process.cwd(), '.env.local');
  const localEnv = existsSync(localEnvPath) ? parse(readFileSync(localEnvPath)) : {};
  for (const [key, val] of Object.entries(localEnv)) if (key !== 'DATABASE_URL' && process.env[key] === undefined) process.env[key] = val;

  const { stagingUrl, liveUrl } = readDatabaseUrls();
  const problems = problemsWithTestDatabase(stagingUrl, liveUrl);
  if (problems.length || !stagingUrl) {
    console.error(`Staging database not usable:\n  - ${problems.join('\n  - ') || 'STAGING_DATABASE_URL is missing from .env.staging'}`);
    process.exit(1);
  }
  process.env.DATABASE_URL = stagingUrl;
  process.env.CONTENT_ROLE = 'staging';

  // Imported only now, so the database client is created with the staging address set above.
  const { default: prisma } = await import('../src/lib/prisma');
  const { runExtractQuestionsBatch, SUPERSEDED_BY_REREAD_TAG } = await import('../src/lib/extract-questions-batch');
  const { recordAuditLog } = await import('../src/lib/audit-log');

  const book = await prisma.book.findUnique({ where: { id: BOOK_ID }, select: { id: true, title: true, className: true } });
  if (!book) throw new Error(`No book ${BOOK_ID} in the staging database`);
  const run = await prisma.bookIngestionRun.findFirst({
    where: { bookId: book.id, sourceDocumentId: { not: null } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, userId: true, totalPages: true, sourceDocumentId: true },
  });
  if (!run?.totalPages || !run.sourceDocumentId) throw new Error(`${book.title} has no rendered pages to extract from`);

  const actorId = ACTOR || run.userId;
  const actor = actorId ? await prisma.user.findUnique({ where: { id: actorId }, select: { id: true, role: true, firstName: true, mobileNumber: true } }) : null;
  if (!actor || actor.role !== 'ADMIN') throw new Error('The questions must be recorded against an admin: pass --as=<admin user id>');
  if (TEST_ACCOUNT_MOBILE.test(actor.mobileNumber ?? '')) throw new Error(`${actor.firstName} is a test account, whose content never publishes to live: pass --as=<a real admin>`);

  const to = Math.min(TO_ARG ?? run.totalPages, run.totalPages);
  const auditContext = { ipAddress: null, userAgent: 'scripts/extract-book-questions.ts' };
  console.log(`${stamp()} ${book.title} (${book.className}): pages ${FROM}-${to} of ${run.totalPages}, as ${actor.firstName}` +
    `${READ_FROM_IMAGES ? ', reading from the page images' : ''}${REREAD ? ', re-reading pages already done' : ''}`);

  if (SUPERSEDE) {
    const pageWindow = FROM === 1 && to === run.totalPages ? {} : { sourcePageStart: { gte: FROM, lte: to } };
    const drafts = await prisma.question.findMany({ where: { bookId: book.id, status: 'DRAFT', ...pageWindow }, select: { id: true, reviewNotes: true } });
    const note = `Archived ${new Date().toISOString().slice(0, 10)}: made from the PDF's damaged text layer. The book was read again from its page images, which saved a cleaner copy of each question.`;
    for (const draft of drafts) {
      await prisma.question.update({
        where: { id: draft.id },
        data: { status: 'ARCHIVED', tags: { push: SUPERSEDED_BY_REREAD_TAG }, reviewNotes: draft.reviewNotes ? `${draft.reviewNotes}\n${note}` : note },
      });
    }
    await recordAuditLog({
      actorId: actor.id, actorRole: 'ADMIN', action: 'BOOK_DRAFTS_SUPERSEDED', entityType: 'Book', entityId: book.id,
      metadata: { pages: [FROM, to], archived: drafts.length, questionIds: drafts.map((d) => d.id), reason: note },
      ...auditContext,
    });
    console.log(`${stamp()} Archived ${drafts.length} unreviewed drafts from the old read (approved questions untouched).`);
  }

  const totals = { pages: 0, saved: 0, duplicates: 0, needsReview: 0, failures: 0 };
  // The first pass reads every page in the window (or every page not done yet); the second retries pages that failed.
  for (const [passName, force] of [['read', REREAD], ['retry failed pages', false]] as const) {
    let start = FROM;
    while (start <= to) {
      const result = await runExtractQuestionsBatch({
        bookId: book.id,
        runId: run.id,
        body: { startPage: start, endPage: to, batchSize: BATCH_SIZE, force, ...(READ_FROM_IMAGES ? { readFromPageImages: true } : {}), ...(PAST_PAPER ? { pastPaper: PAST_PAPER } : {}) },
        actorId: actor.id,
        auditContext,
      });
      if (result.status !== 200) throw new Error(`Batch from page ${start} refused (${result.status}): ${JSON.stringify(result.json)}`);
      const batch = result.json.batch as { startPage: number; endPage?: number; pagesProcessed: number; saved: number; duplicates: number; needsReview: number; failures: string[] };
      if (!batch.pagesProcessed || batch.endPage == null) break;
      totals.pages += batch.pagesProcessed;
      totals.saved += batch.saved;
      totals.duplicates += batch.duplicates;
      totals.needsReview += batch.needsReview;
      totals.failures += batch.failures.length;
      console.log(`${stamp()} ${passName} p${batch.startPage}-${batch.endPage}: +${batch.saved} saved, ${batch.duplicates} duplicates` +
        `${batch.failures.length ? `, FAILED ${batch.failures.join(' | ').slice(0, 300)}` : ''}   [total ${totals.saved} saved over ${totals.pages} pages]`);
      start = batch.endPage + 1;
    }
  }

  const failed = await prisma.documentPage.count({ where: { documentId: run.sourceDocumentId, pageNumber: { gte: FROM, lte: to }, status: 'FAILED' } });
  const byStatus = await prisma.question.groupBy({ by: ['status'], where: { bookId: book.id }, _count: true });
  console.log(`${stamp()} Done: ${totals.saved} questions saved from ${totals.pages} pages, ${totals.duplicates} duplicates skipped, ${failed} pages still failing.`);
  console.log(`${stamp()} ${book.title} now has: ${byStatus.map((s) => `${s._count} ${s.status}`).join(', ')}`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(`${stamp()} Stopped: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
