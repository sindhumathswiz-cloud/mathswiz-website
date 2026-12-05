/**
 * Which official paper a question was set in, read from the source tags extraction records on it
 * (lib/structure-questions.ts asks for them: "CBSE Delhi 2017", "CBSE (F) 2013", "NDA 2019", "JEE Main 2024 (24 Jan
 * Shift 1)"). The past-paper bank (Question.paperExam / paperYear / paperSession) is filled from this, so students can
 * filter by exam, year and chapter.
 *
 * Only tags that name an exam AND a year count. "PYQ" alone, a bare "CBSE", or a book's own tag say nothing about
 * which paper, so they give no result rather than a guess.
 */

export const PAPER_EXAMS = ['CBSE', 'JEE Main', 'JEE Advanced', 'NDA', 'CUET'] as const;
export type PaperExam = (typeof PAPER_EXAMS)[number];

export interface PastPaperRef {
  exam: PaperExam;
  year: number;
  session: string | null;
}

const MIN_YEAR = 1990;

// Region / set codes CBSE papers are printed with, as books abbreviate them.
const CBSE_SESSIONS: Array<[RegExp, string]> = [
  [/\b(?:delhi|d)\b/i, 'Delhi'],
  [/\b(?:all\s*india|ai|a\.?i\.?|o\.?d\.?|outside\s+delhi)\b/i, 'All India'],
  [/\b(?:foreign|f)\b/i, 'Foreign'],
  [/\bcomptt?\.?\b|\bcompartment\b|\bsupplementary\b/i, 'Compartment'],
  [/\b(?:sqp|sample\s*(?:question\s*)?paper)\b/i, 'Sample paper'],
  [/\bterm[\s-]*(?:1|i)\b/i, 'Term 1'],
  [/\bterm[\s-]*(?:2|ii)\b/i, 'Term 2'],
  [/\b(?:north|south|east|west|ajmer|allahabad|panchkula|chennai|guwahati|bhubaneswar|patna|dehradun)\b/i, 'Regional'],
];

function examOf(tag: string): PaperExam | null {
  if (/\bjee\s*(?:adv(?:anced)?\.?)\b|\biit[\s-]*jee\b/i.test(tag)) return 'JEE Advanced';
  if (/\bjee\s*main(?:s)?\b|\baieee\b/i.test(tag)) return 'JEE Main';
  if (/\bnda\b/i.test(tag)) return 'NDA';
  if (/\bcuet\b/i.test(tag)) return 'CUET';
  if (/\bcbse\b/i.test(tag)) return 'CBSE';
  // Books on CBSE often drop the board name: "Delhi 2019", "All India 2013", "Foreign 2011".
  if (/^\s*(?:delhi|all\s*india|foreign|outside\s+delhi)\b/i.test(tag)) return 'CBSE';
  return null;
}

/**
 * The year the paper was sat. An academic year "2021-22" means the 2022 exam, except a Term 1 paper, which was sat
 * at the end of the first calendar year (Term 1 of 2021-22 was sat in Nov-Dec 2021).
 */
function yearOf(tag: string): number | null {
  const range = tag.match(/\b((?:19|20)\d{2})\s*[-–/]\s*(\d{2}|(?:19|20)\d{2})\b/);
  if (range) {
    const first = Number(range[1]);
    const second = range[2].length === 2 ? Math.floor(first / 100) * 100 + Number(range[2]) : Number(range[2]);
    if (second !== first + 1) return null;
    return /\bterm[\s-]*(?:1|i)\b/i.test(tag) ? first : second;
  }
  const single = tag.match(/\b((?:19|20)\d{2})\b/);
  if (!single) return null;
  const year = Number(single[1]);
  return year >= MIN_YEAR && year <= new Date().getFullYear() + 1 ? year : null;
}

function sessionOf(tag: string, exam: PaperExam): string | null {
  if (exam === 'CBSE') {
    for (const [pattern, label] of CBSE_SESSIONS) if (pattern.test(tag.replace(/\bcbse\b/i, ''))) return label;
    return null;
  }
  // JEE / NDA / CUET: whatever names the sitting, e.g. "(24 Jan Shift 1)", "Paper 2", "NDA (I)".
  const shift = tag.match(/\b(\d{1,2}\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s*(?:shift|s)\s*[-–]?\s*\d)?)/i);
  if (shift) return shift[1].replace(/\s+/g, ' ').replace(/\bs\s*(\d)/i, 'Shift $1').trim();
  const paper = tag.match(/\bpaper\s*[-–]?\s*(1|2|i{1,2})\b/i);
  if (paper) return `Paper ${paper[1].toLowerCase() === 'ii' || paper[1] === '2' ? 2 : 1}`;
  if (exam === 'NDA') {
    const sitting = tag.match(/\bnda\s*[-–(]?\s*(i{1,2}|1|2)\b/i);
    if (sitting) return `NDA ${sitting[1] === '2' || sitting[1].toLowerCase() === 'ii' ? 'II' : 'I'}`;
  }
  return null;
}

/** The official paper one tag names, or null when it doesn't name an exam and a year. */
export function parsePastPaperTag(tag: string): PastPaperRef | null {
  if (!tag || tag.length > 80) return null;
  const exam = examOf(tag);
  if (!exam) return null;
  const year = yearOf(tag);
  if (!year) return null;
  return { exam, year, session: sessionOf(tag, exam) };
}

/**
 * The official paper a question's tags name. When several tags name papers (a question set in more than one year),
 * the earliest paper is the one it is filed under: that is the year it first appeared.
 */
export function pastPaperFromTags(tags: readonly string[] | null | undefined): PastPaperRef | null {
  const refs = (tags ?? []).map(parsePastPaperTag).filter((r): r is PastPaperRef => r != null);
  if (refs.length === 0) return null;
  return refs.sort((a, b) => a.year - b.year)[0];
}

/** "CBSE 2017 · Delhi", for showing on a question. */
export function pastPaperLabel(ref: { exam: string; year: number; session?: string | null }): string {
  return `${ref.exam} ${ref.year}${ref.session ? ` · ${ref.session}` : ''}`;
}

/** Marking per question as each exam sets it, used when a student builds a test from that exam's papers. */
export const EXAM_MARKING: Record<PaperExam, { marks: number; negative: number; minutesPerQuestion: number }> = {
  'JEE Main': { marks: 4, negative: 1, minutesPerQuestion: 2 },
  'JEE Advanced': { marks: 4, negative: 1, minutesPerQuestion: 3 },
  NDA: { marks: 2.5, negative: 0.83, minutesPerQuestion: 1 },
  CUET: { marks: 5, negative: 1, minutesPerQuestion: 1.2 },
  CBSE: { marks: 1, negative: 0, minutesPerQuestion: 3 },
};

/** The Question columns for the paper a question's tags name (all null when they name none). */
export function pastPaperFields(tags: readonly string[] | null | undefined): { paperExam: string | null; paperYear: number | null; paperSession: string | null } {
  const ref = pastPaperFromTags(tags);
  return { paperExam: ref?.exam ?? null, paperYear: ref?.year ?? null, paperSession: ref?.session ?? null };
}
