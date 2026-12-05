/**
 * Imports an official past paper (a PDF on this computer) into the STAGING question bank: registers it as a source
 * document, renders its pages, then reads the chosen pages from their images and files every question under the
 * paper's exam, year and sitting (Question.paperExam / paperYear / paperSession). Questions are saved as DRAFTs for
 * review; nothing reaches students until an admin approves and publishes them.
 *
 *   npx tsx scripts/import-past-paper.ts --file="D:/…/JEE-Main-2026-02Apr-Shift1.pdf" \
 *       --title="JEE Main 2026 · 2 Apr Shift 1" --class="Class 12" --paper="JEE Main|2026|2 Apr Shift 1" \
 *       --as=<admin user id> [--from=N --to=N] [--render-only]
 *
 *   --from/--to     the pages holding the maths questions (a JEE paper also has physics and chemistry). Render first
 *                   with --render-only, look at the pages, then run again with the range.
 *   --render-only   register and render, but don't read questions yet
 *
 * Safe to run again: the same PDF is recognised and reused, pages already rendered or read are skipped.
 * The paper itself is kept private (like book PDFs); it is never published as a book on students' shelves.
 */
import { parse } from 'dotenv';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { readDatabaseUrls } from '../e2e/test-database';
import { problemsWithTestDatabase } from '../src/lib/test-database-guard';

const args = process.argv.slice(2);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const FILE = value('file');
const TITLE = value('title');
const CLASS = value('class') || 'Class 12';
const PAPER = value('paper')?.split('|').map((p) => p.trim());
const ACTOR = value('as');
const FROM = value('from') ? Number(value('from')) : null;
const TO = value('to') ? Number(value('to')) : null;
const RENDER_ONLY = args.includes('--render-only');
const TEST_ACCOUNT_MOBILE = /^999000000\d$/;
const stamp = () => new Date().toLocaleTimeString('en-IN', { hour12: false });

async function main() {
  if (!FILE || !TITLE || !PAPER || !ACTOR) {
    console.error('Usage: npx tsx scripts/import-past-paper.ts --file=<pdf> --title=<name> --paper="<exam>|<year>|<sitting>" --as=<admin id> [--class="Class 12"] [--from=N --to=N] [--render-only]');
    process.exit(1);
  }
  if (!existsSync(FILE)) throw new Error(`No file at ${FILE}`);

  const localEnvPath = path.resolve(process.cwd(), '.env.local');
  const localEnv = existsSync(localEnvPath) ? parse(readFileSync(localEnvPath)) : {};
  for (const [key, val] of Object.entries(localEnv)) if (key !== 'DATABASE_URL' && process.env[key] === undefined) process.env[key] = val;
  const { stagingUrl, liveUrl } = readDatabaseUrls();
  const problems = problemsWithTestDatabase(stagingUrl, liveUrl);
  if (problems.length || !stagingUrl) throw new Error(`Staging database not usable: ${problems.join('; ') || 'STAGING_DATABASE_URL missing'}`);
  process.env.DATABASE_URL = stagingUrl;
  process.env.CONTENT_ROLE = 'staging';

  const { default: prisma } = await import('../src/lib/prisma');
  const { registerBookPdf, DuplicateBookPdfError } = await import('../src/lib/book-ingestion-intake');
  const { runPdfInventory, renderPagesBatch } = await import('../src/lib/book-pipeline');
  const { runExtractQuestionsBatch } = await import('../src/lib/extract-questions-batch');
  const { PAPER_EXAMS } = await import('../src/lib/past-paper');

  const [exam, yearText, session] = PAPER;
  const year = Number(yearText);
  if (!PAPER_EXAMS.includes(exam as never) || !Number.isInteger(year)) throw new Error(`--paper must be "<${PAPER_EXAMS.join(' | ')}>|<year>|<sitting>"`);

  const actor = await prisma.user.findUnique({ where: { id: ACTOR }, select: { id: true, role: true, firstName: true, mobileNumber: true } });
  if (!actor || actor.role !== 'ADMIN') throw new Error('--as must be an admin');
  if (TEST_ACCOUNT_MOBILE.test(actor.mobileNumber ?? '')) throw new Error('--as is a test account, whose content never publishes to live');
  const auditContext = { ipAddress: null, userAgent: 'scripts/import-past-paper.ts' };

  // One "book" per paper, never published to students' shelves: it only holds the paper's pages for reading.
  let book = await prisma.book.findFirst({ where: { title: TITLE, className: CLASS }, select: { id: true, title: true, className: true, subject: true } });
  if (!book) {
    book = await prisma.book.create({
      data: { title: TITLE, className: CLASS, subject: 'Mathematics', publisher: exam === 'CBSE' ? 'CBSE' : exam.startsWith('JEE Main') || exam === 'CUET' ? 'NTA' : exam === 'NDA' ? 'UPSC' : 'IIT (JEE Advanced)', publicationYear: year, description: `Official ${exam} paper (${year}${session ? `, ${session}` : ''}), imported for the past-paper bank.`, createdById: actor.id },
      select: { id: true, title: true, className: true, subject: true },
    });
    console.log(`${stamp()} Created paper record "${book.title}"`);
  }

  const buffer = readFileSync(FILE);
  let runId: string;
  try {
    const registered = await registerBookPdf({ bookId: book.id, book, adminId: actor.id, fileName: path.basename(FILE), fileSize: statSync(FILE).size, mimeType: 'application/pdf', buffer });
    runId = registered.ingestionRun.id;
    console.log(`${stamp()} Stored the PDF (${Math.round(buffer.length / 1024)} KB)`);
  } catch (error) {
    if (!(error instanceof DuplicateBookPdfError)) throw error;
    runId = error.duplicate.id;
    console.log(`${stamp()} This PDF is already registered; carrying on with it`);
  }

  const run = await prisma.bookIngestionRun.findUnique({ where: { id: runId }, select: { totalPages: true, sourceDocumentId: true } });
  if (!run?.totalPages) {
    const inventory = await runPdfInventory({ bookId: book.id, runId, actorId: actor.id, auditContext });
    if (inventory.status !== 200) throw new Error(`Page inventory failed: ${JSON.stringify(inventory.json)}`);
    console.log(`${stamp()} ${JSON.stringify((inventory.json as { inventory: unknown }).inventory)}`);
  }

  for (;;) {
    const result = await renderPagesBatch({ bookId: book.id, runId, actorId: actor.id, auditContext, body: { batchSize: 20 } });
    if (result.status !== 200) throw new Error(`Rendering failed: ${JSON.stringify(result.json)}`);
    const json = result.json as { renderedPages: number; totalPages: number; complete: boolean };
    console.log(`${stamp()} Rendered ${json.renderedPages} of ${json.totalPages} pages`);
    if (json.complete) break;
  }

  if (RENDER_ONLY) {
    console.log(`${stamp()} Rendered only. Book ${book.id}, run ${runId}. Look at the pages, then run again with --from/--to.`);
    await prisma.$disconnect();
    return;
  }

  const total = (await prisma.bookIngestionRun.findUnique({ where: { id: runId }, select: { totalPages: true } }))!.totalPages!;
  const from = FROM ?? 1;
  const to = Math.min(TO ?? total, total);
  let start = from;
  let saved = 0;
  while (start <= to) {
    const result = await runExtractQuestionsBatch({
      bookId: book.id, runId, actorId: actor.id, auditContext,
      body: { startPage: start, endPage: to, batchSize: 5, readFromPageImages: true, pastPaper: { exam, year, session: session || null } },
    });
    if (result.status !== 200) throw new Error(`Reading failed: ${JSON.stringify(result.json)}`);
    const batch = result.json.batch as { startPage: number; endPage?: number; pagesProcessed: number; saved: number; failures: string[] };
    if (!batch.pagesProcessed || batch.endPage == null) break;
    saved += batch.saved;
    console.log(`${stamp()} Read pages ${batch.startPage}-${batch.endPage}: +${batch.saved} questions${batch.failures.length ? `, FAILED ${batch.failures.join(' | ').slice(0, 200)}` : ''}`);
    start = batch.endPage + 1;
  }
  console.log(`${stamp()} Done: ${saved} questions saved as drafts from "${book.title}" pages ${from}-${to}.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(`${stamp()} Stopped: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
