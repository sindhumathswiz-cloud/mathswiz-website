/**
 * Files existing questions in the past-paper bank: sets Question.paperExam / paperYear / paperSession from the source
 * tags extraction recorded on them ("CBSE Delhi 2017", "NDA 2019"; lib/past-paper.ts). Runs on the STAGING database;
 * approved questions reach live with the next content sync, like any other edit.
 *
 *   npx tsx scripts/backfill-past-papers.ts            preview: how many questions would be filed, by exam
 *   npx tsx scripts/backfill-past-papers.ts --apply    do it
 *   ... --live                                          on the live database instead (after a schema change that adds
 *                                                       these columns, so both sides file their questions the same way
 *                                                       and the content sync sees them as in step)
 *
 * Safe to run again: it only changes questions whose tags now name a different paper than the one on file, and never
 * clears a paper set by hand on a question whose tags name none.
 */
import { readDatabaseUrls } from '../e2e/test-database';
import { problemsWithTestDatabase } from '../src/lib/test-database-guard';

const APPLY = process.argv.includes('--apply');
const LIVE = process.argv.includes('--live');

async function main() {
  const { stagingUrl, liveUrl } = readDatabaseUrls();
  const problems = problemsWithTestDatabase(stagingUrl, liveUrl);
  if (problems.length || !stagingUrl) {
    console.error(`Staging database not usable:\n  - ${problems.join('\n  - ') || 'STAGING_DATABASE_URL is missing'}`);
    process.exit(1);
  }
  process.env.DATABASE_URL = LIVE ? liveUrl! : stagingUrl;
  console.log(`On the ${LIVE ? 'LIVE' : 'staging'} database.`);
  const { default: prisma } = await import('../src/lib/prisma');
  const { pastPaperFields } = await import('../src/lib/past-paper');

  const questions = await prisma.question.findMany({
    where: { status: { not: 'ARCHIVED' } },
    select: { id: true, tags: true, status: true, paperExam: true, paperYear: true, paperSession: true },
  });
  const changes = questions
    .map((q) => ({ q, next: pastPaperFields(q.tags) }))
    .filter(({ q, next }) => next.paperExam != null
      && (next.paperExam !== q.paperExam || next.paperYear !== q.paperYear || next.paperSession !== q.paperSession));

  const byExam = new Map<string, { all: number; approved: number }>();
  for (const { q, next } of changes) {
    const entry = byExam.get(next.paperExam!) ?? { all: 0, approved: 0 };
    entry.all++;
    if (q.status === 'APPROVED') entry.approved++;
    byExam.set(next.paperExam!, entry);
  }
  console.log(`${changes.length} questions to file in the past-paper bank:`);
  for (const [exam, n] of byExam) console.log(`  ${exam}: ${n.all} (${n.approved} approved)`);

  if (!APPLY) {
    console.log('Preview only. Run again with --apply to do it.');
  } else {
    for (const { q, next } of changes) await prisma.question.update({ where: { id: q.id }, data: next });
    console.log(`Filed ${changes.length} questions.`);
  }
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
