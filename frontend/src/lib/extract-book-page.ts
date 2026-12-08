import path from 'node:path';
import { assertPrivateImageReference, readPrivateImage } from './book-storage';
import { cleanMathpixMarkdown } from './mathpix-parser';
import { structureQuestions } from './structure-questions';
import { analyzeQuestion, type QAIssue } from './question-qa';
import { computeContentHash } from './question-classifier';
import { parseDiagramRegions, parseOcrTextLines, type DiagramRegion, type OcrTextLine } from './diagram-regions';
import { layerFromMathpixLines, type PageTextLayer } from './page-text-layer';
import type { CanonicalQuestion } from './extract-normalizer';
import { nativeFigureRegions, nativeTextLines } from './native-page-figures';

/**
 * Turns one already-rendered book page into canonical, QA-checked questions —
 * the missing link between the render/benchmark pipeline (pdf-page-renderer.ts,
 * book-vision-benchmark.ts) and actual Question rows. Two raw-text sources are
 * supported per page, cheapest first:
 *
 *  1. NATIVE_TEXT — the PDF's own embedded text layer (pdf-page-renderer.ts's
 *     `nativeText`). Free and instant; used whenever the local layout analyzer
 *     did not flag the page as needing vision segmentation and there's enough
 *     text to be worth trusting.
 *  2. MATHPIX_OCR — a page-image OCR call, for scanned/photographed pages or
 *     pages the layout analyzer flagged (`requiresVisionSegmentation`).
 *
 * Either way the resulting text is run through the SAME structuring pipeline
 * (structure-questions.ts -> extract-normalizer.ts) used by the other
 * extraction routes, so behavior stays consistent across entry points.
 *
 * Raw-text acquisition (getPageRawText) and LLM structuring
 * (structurePageQuestions) are exposed as separate steps, not just bundled
 * into extractQuestionsFromPage below, so a caller processing many pages in
 * order (extract-questions/route.ts) can inspect or stitch raw text across a
 * page boundary — e.g. a CASE_STUDY passage split across two printed pages —
 * before it ever reaches the LLM.
 */

export type PageOcrProvider = 'NATIVE_TEXT' | 'MATHPIX_OCR';

export interface PageForExtraction {
  pageNumber: number;
  nativeText: string | null;
  pageImagePath: string | null;
  processedImagePath: string | null;
  requiresVisionSegmentation: boolean;
  // Read the page from its image even when it has a text layer: the book's text layer is damaged (a font that drops
  // maths symbols, or columns run together), so it is not a faithful copy of the printed page.
  readFromImage?: boolean;
  // Pixel size of the rendered page image; lets OCR line positions be stored
  // as page fractions (the selectable text layer). Optional: without it the
  // text still extracts, it just gets no positioned layer.
  width?: number | null;
  height?: number | null;
  // What an earlier run already read from this page with Mathpix. Reused instead of paying for the same OCR again,
  // unless `reocr` asks for a fresh read (a page whose stored text is wrong).
  storedText?: string | null;
  storedProvider?: string | null;
  storedConfidence?: number | null;
  reocr?: boolean;
  // Saved while the page was rendered: its layout (with graph and figure regions) and its text layer. A page read
  // from its own text gets its figures from these, since no image goes to Mathpix (lib/native-page-figures).
  layoutData?: unknown;
  textLayer?: unknown;
}

/** Shorter stored text than this is not trusted as a page's OCR (an empty or failed earlier read). */
const MIN_STORED_OCR_CHARS = 40;

export interface PageRawText {
  provider: PageOcrProvider;
  rawText: string;
  ocrConfidence: number | null;
  // Non-text regions (diagrams/charts/figures/graphs) on this page, in the pixel space of ocrImagePath: the ones
  // Mathpix's line_data flagged, or for a NATIVE_TEXT page the graph and figure regions the layout check marked while
  // rendering. [] when there are none.
  diagramRegions: DiagramRegion[];
  // The OCR'd text lines with their vertical positions, same pixel space as
  // diagramRegions — lets a caller attach each figure to the right question
  // on a multi-question page (figure-question-match.ts). For NATIVE_TEXT, the page's text-layer lines.
  textLines: OcrTextLine[];
  // The page image these diagramRegions' coordinates are relative to — the
  // same file a caller must pass to lib/page-image-crop.ts's
  // cropPageRegion to actually cut one out: the OCR'd image, or the rendered
  // page image for a NATIVE_TEXT page with figures. null when there is none.
  ocrImagePath: string | null;
  // Positioned text for the page-faithful viewer, from the same OCR call (no
  // extra spend). null for NATIVE_TEXT pages -- their layer is built from the
  // PDF while rendering -- or when OCR returned no usable positions.
  textLayer: PageTextLayer | null;
}

export interface ExtractedPageQuestion {
  question: CanonicalQuestion;
  contentHash: string;
  qaIssues: QAIssue[];
}

export interface PageExtractionResult extends PageRawText {
  questions: ExtractedPageQuestion[];
}

// Below this many characters, a page's native text layer is more likely blank
// or garbage (e.g. a diagram-only page) than a usable transcription — OCR the
// page image instead rather than structuring near-nothing.
const MIN_NATIVE_TEXT_CHARS = 40;

function imageMime(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === '.png') return 'image/png';
  if (extension === '.webp') return 'image/webp';
  return 'image/jpeg';
}

// Mathpix page reads requested since the process started (each one is billed), so a long run can report and cap
// what it spends.
let mathpixRequestCount = 0;
export function mathpixRequests(): number {
  return mathpixRequestCount;
}

// Exported for reuse beyond whole-page OCR -- the PDF snip-and-paste tool
// (PageSnipTool.tsx / .../pages/[pageNumber]/snip/route.ts) OCRs a small
// cropped region the exact same way; this function doesn't care whether the
// image it's given is a whole page or a crop of one.
export async function ocrPageWithMathpix(imagePath: string, imageSize?: { width?: number | null; height?: number | null }): Promise<{ text: string; confidence: number | null; diagramRegions: DiagramRegion[]; textLines: OcrTextLine[]; textLayer: PageTextLayer | null; safeImagePath: string }> {
  const safePath = assertPrivateImageReference(imagePath);
  if (!process.env.MATHPIX_APP_ID || !process.env.MATHPIX_APP_KEY) {
    throw new Error('Mathpix credentials are not configured (MATHPIX_APP_ID / MATHPIX_APP_KEY)');
  }
  const bytes = await readPrivateImage(imagePath);
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(bytes)], { type: imageMime(safePath) }), path.basename(safePath));
  form.set('options_json', JSON.stringify({
    formats: ['text'],
    rm_spaces: false,
    math_inline_delimiters: ['\\(', '\\)'],
    math_display_delimiters: ['\\[', '\\]'],
    // line_data carries per-line type + bounding-contour data, including
    // non-text lines (diagrams/charts/figures) that `formats: ['text']`
    // alone silently drops. Requesting it is what makes image capture
    // possible at all; see diagram-regions.ts for how it's interpreted.
    // This is a TOP-LEVEL request field, not a member of `data_options`
    // (that object only accepts specific `include_*` keys for the `data`
    // field's math/table sub-formats — asciimath, latex, mathml, tsv,
    // table_html — and rejects unknown ones, which is what nesting this
    // under it did: Mathpix's real API returned
    // `Unknown: "include_line_data"` for every single page, silently
    // failing the whole extraction run since callers only surface
    // saved/duplicate/needsReview counts, not per-page failures).
    include_line_data: true,
  }));
  mathpixRequestCount++;
  const response = await fetch('https://api.mathpix.com/v3/text', {
    method: 'POST',
    headers: { app_id: process.env.MATHPIX_APP_ID, app_key: process.env.MATHPIX_APP_KEY },
    body: form,
    signal: AbortSignal.timeout(90_000),
  });
  const output = await response.json();
  // A blank page: Mathpix answers "Content not found" (error id image_no_content). That is a page with nothing on it,
  // not a failed read, so it comes back empty instead of being retried and paid for again.
  if (output.error_info?.id === 'image_no_content' || /content not found/i.test(String(output.error ?? ''))) {
    return { text: '', confidence: null, diagramRegions: [], textLines: [], textLayer: null, safeImagePath: safePath };
  }
  if (!response.ok || output.error) throw new Error(output.error || `Mathpix returned ${response.status}`);
  const text = typeof output.text === 'string' ? output.text : '';
  return {
    text: cleanMathpixMarkdown(text),
    confidence: typeof output.confidence === 'number' ? output.confidence : null,
    diagramRegions: parseDiagramRegions(output.line_data),
    textLines: parseOcrTextLines(output.line_data),
    // Prefer the size we rendered the page at; fall back to what Mathpix
    // reports for the image it read.
    textLayer: layerFromMathpixLines(
      output.line_data,
      imageSize?.width || Number(output.image_width) || 0,
      imageSize?.height || Number(output.image_height) || 0,
    ),
    safeImagePath: safePath,
  };
}

/**
 * Step 1: resolve a rendered page's raw transcribed text (native PDF text
 * layer when trustworthy, otherwise a Mathpix OCR call on the page image).
 * Split out from structuring below so a caller can stitch two pages' raw
 * text together before it reaches the LLM.
 */
export async function getPageRawText(page: PageForExtraction): Promise<PageRawText> {
  const nativeText = (page.nativeText || '').trim();
  const trustNativeText = !page.readFromImage && !page.requiresVisionSegmentation && nativeText.length >= MIN_NATIVE_TEXT_CHARS;

  if (trustNativeText) {
    // A trustworthy native text layer means no image goes to Mathpix, so the figures come from the layout check that
    // ran while the page was rendered, cropped from the rendered page image (lib/native-page-figures). No OCR cost.
    const regions = page.pageImagePath ? nativeFigureRegions(page.layoutData, page.width, page.height) : [];
    return {
      provider: 'NATIVE_TEXT', rawText: nativeText, ocrConfidence: null, textLayer: null,
      diagramRegions: regions,
      textLines: regions.length ? nativeTextLines(page.textLayer, page.height) : [],
      ocrImagePath: regions.length ? page.pageImagePath : null,
    };
  }

  const stored = (page.storedText || '').trim();
  if (!page.reocr && page.storedProvider === 'MATHPIX_OCR' && stored.length >= MIN_STORED_OCR_CHARS) {
    // Already read by Mathpix: structure the stored text again at no OCR cost. Its figures were cropped on that
    // first read, and its text layer is kept (a null layer here changes nothing).
    return { provider: 'MATHPIX_OCR', rawText: stored, ocrConfidence: page.storedConfidence ?? null, diagramRegions: [], textLines: [], ocrImagePath: null, textLayer: null };
  }

  const imagePath = page.processedImagePath || page.pageImagePath;
  if (!imagePath) {
    // Nothing usable on this page: no trustworthy text layer and no image to OCR.
    return { provider: 'NATIVE_TEXT', rawText: '', ocrConfidence: null, diagramRegions: [], textLines: [], ocrImagePath: null, textLayer: null };
  }
  const ocr = await ocrPageWithMathpix(imagePath, { width: page.width, height: page.height });
  return {
    provider: 'MATHPIX_OCR',
    rawText: ocr.text,
    ocrConfidence: ocr.confidence,
    diagramRegions: ocr.diagramRegions,
    textLines: ocr.textLines,
    ocrImagePath: ocr.safeImagePath,
    textLayer: ocr.textLayer,
  };
}

/**
 * Step 2: structure already-resolved raw text into canonical, QA-checked
 * questions. `rawText` may be a single page's text, or a caller-assembled
 * combination of several pages' text (case-study stitching).
 *
 * `distrustEmpty` (from a confirmed chapter manifest) forces the provider
 * fallback chain to keep going when a model returns a parseable-but-empty
 * result for a page known to contain questions — see structureQuestions.
 */
export async function structurePageQuestions(rawText: string, opts: { distrustEmpty?: boolean } = {}): Promise<ExtractedPageQuestion[]> {
  if (!rawText.trim()) return [];

  const canonicalQuestions = await structureQuestions(rawText, opts);
  return canonicalQuestions.map((question) => ({
    question,
    contentHash: computeContentHash(question.questionContent),
    qaIssues: analyzeQuestion({
      content: question.questionContent,
      options: question.options,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      type: question.type,
    }),
  }));
}

/**
 * Convenience wrapper combining both steps for a single page processed in
 * isolation. Callers that need cross-page stitching (extract-questions'
 * route) use getPageRawText/structurePageQuestions directly instead.
 */
export async function extractQuestionsFromPage(page: PageForExtraction): Promise<PageExtractionResult> {
  const raw = await getPageRawText(page);
  const questions = await structurePageQuestions(raw.rawText);
  return { ...raw, questions };
}
