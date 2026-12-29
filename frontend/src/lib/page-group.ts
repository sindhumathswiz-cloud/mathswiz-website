import type { ExtractedPageQuestion } from './extract-book-page';
import { sourceAgreement } from './source-agreement';

/** One page's text, as sent to the AI together with the other pages of its batch. */
export interface PageText {
  id: string;
  pageNumber: number;
  text: string;
}

export interface GroupedQuestion {
  extracted: ExtractedPageQuestion;
  /** The page the question ends on: its own page, or the next one when it runs on to it. */
  endPage: number;
}

// Adding the next page must raise the share of the question found in the text by this much for the question to count
// as running on to that page, so a few words in common with the next page are not enough.
const SPAN_GAIN = 0.1;

/** Several pages' text as one input, each page after a "=== PAGE N ===" line that the structuring prompt explains. */
export function combinePages(pages: PageText[]): string {
  return pages.map((p) => `=== PAGE ${p.pageNumber} ===\n${p.text}`).join('\n\n');
}

/**
 * Files each question of a multi-page AI reply under the page holding most of its text, judged from the text itself
 * rather than trusted from the model. On a tie the earlier page wins, as a question starts there. Every page appears
 * in the result, with no questions when none were found on it.
 */
export function assignToPages(questions: ExtractedPageQuestion[], pages: PageText[]): Map<number, GroupedQuestion[]> {
  const byPage = new Map<number, GroupedQuestion[]>(pages.map((p) => [p.pageNumber, []]));
  if (pages.length === 0) return byPage;
  for (const extracted of questions) {
    const content = extracted.question.questionContent;
    const shares = pages.map((p) => sourceAgreement(content, p.text));
    const best = shares.indexOf(Math.max(...shares));
    const page = pages[best];
    const next = pages[best + 1];
    const runsOn = next && next.pageNumber === page.pageNumber + 1
      && sourceAgreement(content, `${page.text}\n${next.text}`) - shares[best] >= SPAN_GAIN;
    byPage.get(page.pageNumber)!.push({ extracted, endPage: runsOn ? next.pageNumber : page.pageNumber });
  }
  return byPage;
}
