import { beforeEach, describe, expect, it, vi } from 'vitest';

const getAuthenticatedUser = vi.fn();
const startDraftClock = vi.fn();
const recordAuditLog = vi.fn();
const getPageRawText = vi.fn();
const structurePageQuestions = vi.fn();
const cropPageRegion = vi.fn();

const bookIngestionRun = { findFirst: vi.fn(), update: vi.fn() };
const book = { findUnique: vi.fn() };
const documentPage = { findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn(), count: vi.fn() };
const question = { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() };
const pageFigure = { create: vi.fn(), updateMany: vi.fn(), count: vi.fn() };
const bookChapter = { findFirst: vi.fn(), aggregate: vi.fn(), create: vi.fn() };
const loadConfirmedChapters = vi.fn();

vi.mock('@/lib/auth-server', () => ({ getAuthenticatedUser }));
vi.mock('@/lib/prisma', () => ({ default: { bookIngestionRun, book, documentPage, question, pageFigure, bookChapter } }));
vi.mock('@/lib/audit-log', () => ({ recordAuditLog, requestAuditContext: () => ({}) }));
vi.mock('@/lib/draft-retention', () => ({ startDraftClock }));
vi.mock('@/lib/extract-book-page', () => ({ getPageRawText, structurePageQuestions }));
vi.mock('@/lib/page-image-crop', () => ({ cropPageRegion }));
vi.mock('@/lib/book-manifest', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/book-manifest')>()),
  loadConfirmedChapters,
}));
// isLikelyCaseStudyFragment is left un-mocked (real implementation) — it's a
// pure regex/shape check, and using the real thing here is what actually
// exercises the stitching decisions below rather than just asserting on a stub.

function post(body: unknown) {
  return new Request('http://localhost/api/admin/books/book-1/ingestions/run-1/extract-questions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

const params = Promise.resolve({ id: 'book-1', runId: 'run-1' });

const CASE_STUDY_PASSAGE = 'Read the following and answer any four questions from (i) to (v).\n\nA general election of Lok Sabha is a gigantic exercise.';
const CASE_STUDY_SUBQUESTIONS = '(i) Which of the following is true?\n(a) X\n(b) Y';

describe('POST /api/admin/books/[id]/ingestions/[runId]/extract-questions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAuthenticatedUser.mockResolvedValue({ user: { id: 'admin-1', role: 'ADMIN' } });
    bookIngestionRun.findFirst.mockResolvedValue({ id: 'run-1', sourceDocumentId: 'doc-1', totalPages: 2, extractedQuestions: 0, reviewRequired: 0, providerConfig: null });
    bookIngestionRun.update.mockResolvedValue({ extractedQuestions: 1, reviewRequired: 0, stage: 'QUESTION_EXTRACTION' });
    book.findUnique.mockResolvedValue({ className: 'Class 12', subject: 'Mathematics' });
    question.findMany.mockResolvedValue([]);
    question.create.mockResolvedValue({ id: 'q-1' });
    documentPage.update.mockResolvedValue({});
    documentPage.findFirst.mockResolvedValue(null);
    documentPage.count.mockResolvedValueOnce(0).mockResolvedValueOnce(2);
    bookChapter.findFirst.mockResolvedValue(null);
    bookChapter.aggregate.mockResolvedValue({ _max: { orderIndex: null } });
    bookChapter.create.mockResolvedValue({ id: 'chapter-1' });
    cropPageRegion.mockResolvedValue({ imagePath: '/private/crop.jpg', width: 200, height: 200 });
    // Deterministic id derived from the file name embedded in imageUrl (e.g.
    // ".../pf-page-1-0.jpg" -> "pf-page-1-0"), so a test can predict which
    // PageFigure id a later updateMany assignment should reference.
    pageFigure.create.mockImplementation(async ({ data }: { data: { imageUrl: string } }) => ({
      id: data.imageUrl.split('/').pop()!.replace(/\.jpg$/, ''),
    }));
    pageFigure.updateMany.mockResolvedValue({ count: 0 });
    loadConfirmedChapters.mockResolvedValue([]);
  });

  it('rejects non-admin callers', async () => {
    getAuthenticatedUser.mockResolvedValue({ error: new Response(null, { status: 403 }) });
    const { POST } = await import('./route');
    const response = (await POST(post({}), { params })) as Response;
    expect(response.status).toBe(403);
  });

  it('requires pages to have been rendered first', async () => {
    bookIngestionRun.findFirst.mockResolvedValue({ id: 'run-1', sourceDocumentId: null, totalPages: null, extractedQuestions: 0, reviewRequired: 0, providerConfig: null });
    const { POST } = await import('./route');
    const response = (await POST(post({}), { params })) as Response;
    expect(response.status).toBe(409);
  });

  it('extracts, saves and de-duplicates questions, and marks pages completed', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
      { id: 'page-2', pageNumber: 2, nativeText: 'text', pageImagePath: '/p2.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
    ]);
    getPageRawText
      .mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page one text', ocrConfidence: null })
      .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: 'page two text', ocrConfidence: 0.9 });
    // Both pages go to the AI in one call.
    structurePageQuestions.mockResolvedValueOnce([
      { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: 'sol', tags: [], topic: 'Integration by parts basics', method: 'Integration by parts', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-1', qaIssues: [] },
      { question: { questionContent: 'Q2', type: 'INTEGER', difficulty: 'HARD', options: [], correctAnswer: '5', explanation: '', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'NONE' }, contentHash: 'hash-2', qaIssues: [{ severity: 'error', code: 'X', message: 'bad' }] },
    ]);
    // hash-2 already exists as an APPROVED question elsewhere -> duplicate, not saved.
    question.findMany.mockImplementation(async ({ where }: { where: { contentHash?: { in: string[] } } }) => (
      where.contentHash?.in.includes('hash-2') ? [{ contentHash: 'hash-2' }] : []
    ));

    const { POST } = await import('./route');
    const response = (await POST(post({ startPage: 1, batchSize: 5 }), { params })) as Response;
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(structurePageQuestions).toHaveBeenCalledTimes(1);
    expect(structurePageQuestions).toHaveBeenCalledWith('=== PAGE 1 ===\npage one text\n\n=== PAGE 2 ===\npage two text', { distrustEmpty: false });
    expect(question.create).toHaveBeenCalledTimes(1);
    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        content: 'Q1', contentHash: 'hash-1', bookId: 'book-1', status: 'DRAFT', sourcePageStart: 1, sourcePageEnd: 1, verificationStatus: 'STRUCTURALLY_VALID',
        // "Integration by parts basics" snaps to the canonical CBSE chapter "Integrals" via chapter-classifier's alias list.
        topic: 'Integrals', subTopic: 'Integration by parts', bookChapterId: 'chapter-1',
      }),
    }));
    expect(bookChapter.create).toHaveBeenCalledWith({ data: { bookId: 'book-1', name: 'Integrals', orderIndex: 1 } });
    expect(data.batch.saved).toBe(1);
    expect(data.batch.duplicates).toBe(1);
    expect(documentPage.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'page-1' }, data: expect.objectContaining({ status: 'COMPLETED', ocrProvider: 'NATIVE_TEXT' }) }));
    expect(documentPage.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'page-2' }, data: expect.objectContaining({ status: 'COMPLETED', ocrProvider: 'MATHPIX_OCR' }) }));
  });

  it('stores the OCR text layer for a Mathpix page, leaves native-text pages alone, and starts the 60-day draft clock', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null, width: 1000, height: 1400 },
      { id: 'page-2', pageNumber: 2, nativeText: '', pageImagePath: '/p2.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true }, width: 1000, height: 1400 },
    ]);
    const ocrLayer = { version: 1, source: 'MATHPIX_OCR', lines: [{ x: 0.1, y: 0.1, w: 0.5, h: 0.02, text: '$x^2$', kind: 'math' }] };
    getPageRawText
      .mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page one text', ocrConfidence: null, textLayer: null })
      .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: 'page two text', ocrConfidence: 0.9, textLayer: ocrLayer });
    structurePageQuestions.mockResolvedValue([]);

    const { POST } = await import('./route');
    expect(((await POST(post({ startPage: 1, batchSize: 5 }), { params })) as Response).status).toBe(200);

    // The page was OCR'd at the size it was rendered at, so line positions can be stored as page fractions.
    expect(getPageRawText).toHaveBeenNthCalledWith(2, expect.objectContaining({ width: 1000, height: 1400 }));
    const nativePageUpdate = documentPage.update.mock.calls.find(([arg]) => arg.where.id === 'page-1')![0];
    const ocrPageUpdate = documentPage.update.mock.calls.find(([arg]) => arg.where.id === 'page-2')![0];
    // A page with no OCR layer must not overwrite one built earlier.
    expect(nativePageUpdate.data).not.toHaveProperty('textLayer');
    expect(ocrPageUpdate.data.textLayer).toEqual(ocrLayer);
    expect(startDraftClock).toHaveBeenCalledWith('run-1');
  });

  describe('explanationType-derived tags', () => {
    it('tags a HINT-only question with "Questions without Solutions" and "Hint Available"', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page text', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: 'Hint: use substitution.', explanationType: 'HINT', tags: [], topic: '', method: '', printedNumber: '' }, contentHash: 'hash-hint', qaIssues: [] },
      ]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, batchSize: 5 }), { params });

      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ tags: expect.arrayContaining(['Questions without Solutions', 'Hint Available']) }),
      }));
    });

    it('tags a question with no solution or hint at all with only "Questions without Solutions"', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page text', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: '', explanationType: 'NONE', tags: ['CBSE 2019'], topic: '', method: '', printedNumber: '' }, contentHash: 'hash-none', qaIssues: [] },
      ]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, batchSize: 5 }), { params });

      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ tags: ['CBSE 2019', 'Questions without Solutions'] }),
      }));
    });

    it('does not add either tag when a full solution was captured', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page text', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: 'Full worked solution.', explanationType: 'FULL', tags: [], topic: '', method: '', printedNumber: '' }, contentHash: 'hash-full', qaIssues: [] },
      ]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, batchSize: 5 }), { params });

      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ tags: [] }),
      }));
    });
  });

  it('reads pages from their images once the book is set to, and keeps the setting on the run', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'a long but damaged text layer', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: 'page one text', ocrConfidence: 0.9 });
    structurePageQuestions.mockResolvedValue([]);

    const { POST } = await import('./route');
    expect(((await POST(post({ startPage: 1, readFromPageImages: true }), { params })) as Response).status).toBe(200);

    expect(getPageRawText).toHaveBeenCalledWith(expect.objectContaining({ pageNumber: 1, readFromImage: true }));
    expect(bookIngestionRun.update).toHaveBeenCalledWith({ where: { id: 'run-1' }, data: { providerConfig: { readFromPageImages: true } } });
    // Every later write of the run's settings keeps it.
    for (const [call] of bookIngestionRun.update.mock.calls) {
      const config = (call as { data: { providerConfig?: Record<string, unknown> } }).data.providerConfig;
      if (config) expect(config.readFromPageImages).toBe(true);
    }
  });

  it('keeps reading from the page images on a later batch that does not mention it', async () => {
    bookIngestionRun.findFirst.mockResolvedValue({ id: 'run-1', sourceDocumentId: 'doc-1', totalPages: 2, extractedQuestions: 0, reviewRequired: 0, providerConfig: { readFromPageImages: true } });
    documentPage.findMany.mockResolvedValue([
      { id: 'page-2', pageNumber: 2, nativeText: 'text', pageImagePath: '/p2.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: 'page two text', ocrConfidence: 0.9 });
    structurePageQuestions.mockResolvedValue([]);

    const { POST } = await import('./route');
    await POST(post({ startPage: 2 }), { params });
    expect(getPageRawText).toHaveBeenCalledWith(expect.objectContaining({ readFromImage: true }));
  });

  it('on a book read from its page images, also picks pages done earlier from the PDF text layer, but not pages already read from their image', async () => {
    bookIngestionRun.findFirst.mockResolvedValue({ id: 'run-1', sourceDocumentId: 'doc-1', totalPages: 2, extractedQuestions: 0, reviewRequired: 0, providerConfig: { readFromPageImages: true } });
    documentPage.findMany.mockResolvedValue([]);

    const { POST } = await import('./route');
    await POST(post({ startPage: 1 }), { params });

    expect(documentPage.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        OR: [
          { status: { not: 'COMPLETED' } },
          { status: 'COMPLETED', OR: [{ ocrProvider: null }, { ocrProvider: { not: 'MATHPIX_OCR' } }] },
        ],
      }),
    }));
  });

  it('on a book read from its PDF text layer, picks only pages not done yet', async () => {
    documentPage.findMany.mockResolvedValue([]);

    const { POST } = await import('./route');
    await POST(post({ startPage: 1 }), { params });

    expect(documentPage.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: { not: 'COMPLETED' } }) }));
  });

  it('skips a question the book already has (here a draft from an earlier read) read again, but saves a look-alike with other numbers', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-5', pageNumber: 5, nativeText: 'text', pageImagePath: '/p5.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: 'page five text', ocrConfidence: 0.9 });
    const base = { type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: '', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'NONE' };
    structurePageQuestions.mockResolvedValue([
      // The approved question, read again with different spacing and LaTeX.
      { question: { ...base, questionContent: 'If $A = \\{5, 6, 7\\}$, find $P(A)$, the power set of A.' }, contentHash: 'hash-reread', qaIssues: [] },
      // Reads almost the same but is a different question: different numbers.
      { question: { ...base, questionContent: 'If $A = \\{5, 6, 8\\}$, find $P(A)$, the power set of A.' }, contentHash: 'hash-other', qaIssues: [] },
    ]);
    question.findMany.mockImplementation(async ({ where }: { where: { sourcePageStart?: unknown } }) => (
      where.sourcePageStart ? [{ id: 'draft-1', content: 'If A={5,6,7}, find P(A), the power set of A.' }] : []
    ));

    const { POST } = await import('./route');
    const data = await ((await POST(post({ startPage: 5 }), { params })) as Response).json();

    expect(question.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { bookId: 'book-1', status: { not: 'ARCHIVED' }, sourcePageStart: { gte: 2, lte: 8 } },
    }));
    expect(question.create).toHaveBeenCalledTimes(1);
    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ contentHash: 'hash-other' }) }));
    expect(data.batch.duplicates).toBe(1);
  });

  it('files every question of an uploaded official paper under its exam, year and sitting, and keeps the setting', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: 'page one text', ocrConfidence: 0.9 });
    structurePageQuestions.mockResolvedValue([{ question: { questionContent: 'Q1', type: 'SINGLE_CHOICE', difficulty: 'MEDIUM', options: ['1', '2'], correctAnswer: 'A', explanation: '', tags: [], topic: '', method: '', printedNumber: '1', explanationType: 'NONE' }, contentHash: 'hash-p1', qaIssues: [] }]);

    const { POST } = await import('./route');
    await POST(post({ startPage: 1, pastPaper: { exam: 'JEE Main', year: 2025, session: '22 Jan Shift 1' } }), { params });

    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        paperExam: 'JEE Main', paperYear: 2025, paperSession: '22 Jan Shift 1',
        tags: expect.arrayContaining(['PYQ', 'JEE Main 2025 · 22 Jan Shift 1']),
      }),
    }));
    expect(bookIngestionRun.update).toHaveBeenCalledWith({ where: { id: 'run-1' }, data: { providerConfig: { pastPaper: { exam: 'JEE Main', year: 2025, session: '22 Jan Shift 1' } } } });
  });

  it('reads a neatly numbered official paper with patterns, without calling the AI', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
      { id: 'page-2', pageNumber: 2, nativeText: 'text', pageImagePath: '/p2.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText
      .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: '1. The value of $\\sin 30^\\circ$ is\n(a) $0$ (b) $\\frac{1}{2}$ (c) $1$ (d) $2$', ocrConfidence: 0.9 })
      .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: '2. Find the derivative of $x^3$ with respect to $x$.', ocrConfidence: 0.9 });

    const { POST } = await import('./route');
    await POST(post({ startPage: 1, batchSize: 5, pastPaper: { exam: 'JEE Main', year: 2025, session: '22 Jan Shift 1' } }), { params });

    expect(structurePageQuestions).not.toHaveBeenCalled();
    expect(question.create).toHaveBeenCalledTimes(2);
    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ content: 'The value of $\\sin 30^\\circ$ is', options: ['$0$', '$\\frac{1}{2}$', '$1$', '$2$'], type: 'SINGLE_CHOICE', correctAnswer: null, printedNumber: '1', sourcePageStart: 1 }),
    }));
    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ content: 'Find the derivative of $x^3$ with respect to $x$.', printedNumber: '2', sourcePageStart: 2 }),
    }));
  });

  it('ignores a past-paper setting that names no known exam', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: 'page one text', ocrConfidence: 0.9 });
    structurePageQuestions.mockResolvedValue([{ question: { questionContent: 'Q1', type: 'SINGLE_CHOICE', difficulty: 'MEDIUM', options: ['1', '2'], correctAnswer: 'A', explanation: '', tags: [], topic: '', method: '', printedNumber: '1', explanationType: 'NONE' }, contentHash: 'hash-p2', qaIssues: [] }]);

    const { POST } = await import('./route');
    await POST(post({ startPage: 1, pastPaper: { exam: 'Olympiad', year: 2025 } }), { params });

    expect(question.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ paperExam: null, paperYear: null }) }));
  });

  it('does not count a draft archived as superseded by a re-read as a duplicate', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: 'page one text', ocrConfidence: 0.9 });
    structurePageQuestions.mockResolvedValue([{ question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: '', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'NONE' }, contentHash: 'hash-1', qaIssues: [] }]);

    const { POST } = await import('./route');
    await POST(post({ startPage: 1 }), { params });

    expect(question.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        contentHash: { in: ['hash-1'] },
        OR: [{ bookId: 'book-1', NOT: { status: 'ARCHIVED', tags: { has: 'Superseded: book re-read from page images' } } }, { status: 'APPROVED' }],
      },
    }));
  });

  it('keeps a page\'s Mathpix read when structuring it fails, so the retry does not pay for it again', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-7', pageNumber: 7, nativeText: 'damaged', pageImagePath: '/p7.png', processedImagePath: null, layoutData: null, rawMarkdown: null },
    ]);
    getPageRawText.mockResolvedValue({ provider: 'MATHPIX_OCR', rawText: '1. If $A=\\{5,6,7\\}$, find $P(A)$.', ocrConfidence: 0.95 });
    structurePageQuestions.mockRejectedValue(new Error('structureQuestions: all 3 providers failed (429 daily limit)'));

    const { POST } = await import('./route');
    const data = await ((await POST(post({ startPage: 7 }), { params })) as Response).json();

    expect(data.batch.failures).toHaveLength(1);
    expect(documentPage.update).toHaveBeenCalledWith({
      where: { id: 'page-7' },
      data: { rawMarkdown: '1. If $A=\\{5,6,7\\}$, find $P(A)$.', ocrProvider: 'MATHPIX_OCR', ocrConfidence: 0.95 },
    });
    expect(documentPage.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'page-7' }, data: expect.objectContaining({ status: 'FAILED' }) }));
  });

  it('marks a page FAILED and continues the batch when extraction throws', async () => {
    documentPage.findMany.mockResolvedValue([
      { id: 'page-1', pageNumber: 1, nativeText: 'text', pageImagePath: '/p1.png', processedImagePath: null, layoutData: null },
    ]);
    getPageRawText.mockRejectedValue(new Error('OCR provider timed out'));

    const { POST } = await import('./route');
    const response = (await POST(post({}), { params })) as Response;
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(question.create).not.toHaveBeenCalled();
    expect(documentPage.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'page-1' }, data: expect.objectContaining({ status: 'FAILED' }) }));
    expect(data.batch.failures).toEqual(['Page 1: OCR provider timed out']);
  });

  it('reports completion with no work left when every rendered page is already extracted', async () => {
    documentPage.findMany.mockResolvedValue([]);
    documentPage.count.mockReset();
    documentPage.count.mockResolvedValue(0); // unrendered + failedRemaining counts
    documentPage.findFirst.mockResolvedValue(null); // no earlier FAILED page

    const { POST } = await import('./route');
    const response = (await POST(post({}), { params })) as Response;
    const data = await response.json();

    expect(data.complete).toBe(true);
    expect(data.nextStartPage).toBeNull();
    // The only write on the "genuinely done" path is resetting the failed-retry
    // cycle counter — never the full IN_PROGRESS extraction-progress update.
    expect(bookIngestionRun.update).toHaveBeenCalledTimes(1);
    expect(bookIngestionRun.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { providerConfig: expect.objectContaining({ failureRetryCycles: 0 }) },
    }));
  });

  describe('case-study page stitching', () => {
    it('reads a passage and its questions on the next page in the one batch call, and saves one question across both pages', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-24', pageNumber: 24, nativeText: null, pageImagePath: '/p24.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
        { id: 'page-25', pageNumber: 25, nativeText: null, pageImagePath: '/p25.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText
        .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_PASSAGE, ocrConfidence: 0.9 })
        .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_SUBQUESTIONS, ocrConfidence: 0.92 });
      structurePageQuestions.mockResolvedValueOnce([{ question: { questionContent: `${CASE_STUDY_PASSAGE}\n\n${CASE_STUDY_SUBQUESTIONS}`, type: 'CASE_STUDY', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'combined solution', tags: [], topic: 'Relations and Functions', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-cs', qaIssues: [] }]);

      const { POST } = await import('./route');
      const response = (await POST(post({ startPage: 24, batchSize: 5 }), { params })) as Response;
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(structurePageQuestions).toHaveBeenCalledTimes(1);
      expect(question.create).toHaveBeenCalledTimes(1);
      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          contentHash: 'hash-cs', sourcePageStart: 24, sourcePageEnd: 25,
          originalRawText: `${CASE_STUDY_PASSAGE}\n\n${CASE_STUDY_SUBQUESTIONS}`,
          sourceLocator: expect.objectContaining({ documentPageIds: ['page-24', 'page-25'] }),
        }),
      }));
      expect(documentPage.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'page-24' }, data: expect.objectContaining({ status: 'COMPLETED', detectedQuestions: 1 }) }));
      expect(documentPage.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'page-25' }, data: expect.objectContaining({ status: 'COMPLETED', detectedQuestions: 0 }) }));
      expect(data.batch.saved).toBe(1);
      // The fragment resolved within this batch -> nothing left pending.
      expect(bookIngestionRun.update).toHaveBeenLastCalledWith(expect.objectContaining({
        data: expect.objectContaining({ providerConfig: expect.objectContaining({ pendingCaseStudyFragment: null }) }),
      }));
    });

    it('persists a pending fragment across batches and picks it up on the next call', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-24', pageNumber: 24, nativeText: null, pageImagePath: '/p24.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_PASSAGE, ocrConfidence: 0.9 });
      structurePageQuestions.mockResolvedValueOnce([]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 24, batchSize: 1 }), { params });

      expect(question.create).not.toHaveBeenCalled();
      expect(bookIngestionRun.update).toHaveBeenLastCalledWith(expect.objectContaining({
        data: expect.objectContaining({
          providerConfig: expect.objectContaining({
            pendingCaseStudyFragment: expect.objectContaining({ startPage: 24, lastPage: 24, text: CASE_STUDY_PASSAGE, documentPageIds: ['page-24'] }),
          }),
        }),
      }));
    });

    it('saves a held passage with the run straight away, so a request that dies mid-batch does not lose it', async () => {
      // The passage is on the batch's last page, so its questions are on a page the batch call did not see.
      documentPage.findMany.mockResolvedValue([
        { id: 'page-23', pageNumber: 23, nativeText: 'text', pageImagePath: '/p23.png', processedImagePath: null, layoutData: null },
        { id: 'page-24', pageNumber: 24, nativeText: null, pageImagePath: '/p24.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText
        .mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'Find x if 2x + 3 = 7.', ocrConfidence: null })
        .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_PASSAGE, ocrConfidence: 0.9 });
      structurePageQuestions.mockResolvedValueOnce([{ question: { questionContent: 'Find x if 2x + 3 = 7.', type: 'INTEGER', difficulty: 'EASY', options: [], correctAnswer: '', explanation: '', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'NONE' }, contentHash: 'hash-23', qaIssues: [] }]);
      // The connection to the database drops while page 24 is being saved: the request fails before the batch ends.
      // (Page 24's Mathpix read is written as soon as it is paid for, then page 23's result; saving page 24's fails.)
      documentPage.update.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValue(new Error('Connection terminated unexpectedly'));

      const { POST } = await import('./route');
      await expect(POST(post({ startPage: 23, batchSize: 5 }), { params })).rejects.toThrow('Connection terminated');

      expect(bookIngestionRun.update).toHaveBeenCalledWith(expect.objectContaining({
        data: { providerConfig: expect.objectContaining({ pendingCaseStudyFragment: expect.objectContaining({ startPage: 24, lastPage: 24, text: CASE_STUDY_PASSAGE }) }) },
      }));
    });

    it('resumes a fragment carried over from providerConfig into a fresh request', async () => {
      bookIngestionRun.findFirst.mockResolvedValue({
        id: 'run-1', sourceDocumentId: 'doc-1', totalPages: 2, extractedQuestions: 0, reviewRequired: 0,
        providerConfig: { pendingCaseStudyFragment: { startPage: 24, lastPage: 24, text: CASE_STUDY_PASSAGE, documentPageIds: ['page-24'], chainLength: 1 } },
      });
      documentPage.findMany.mockResolvedValue([
        { id: 'page-25', pageNumber: 25, nativeText: null, pageImagePath: '/p25.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_SUBQUESTIONS, ocrConfidence: 0.92 });
      structurePageQuestions.mockResolvedValueOnce([{ question: { questionContent: 'combined', type: 'CASE_STUDY', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'combined solution', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-cs', qaIssues: [] }]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 25, batchSize: 5 }), { params });

      expect(structurePageQuestions).toHaveBeenCalledWith(`${CASE_STUDY_PASSAGE}\n\n${CASE_STUDY_SUBQUESTIONS}`, { distrustEmpty: false });
      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ sourcePageStart: 24, sourcePageEnd: 25 }),
      }));
    });

    it('drops a stale pending fragment instead of stitching non-adjacent pages', async () => {
      bookIngestionRun.findFirst.mockResolvedValue({
        id: 'run-1', sourceDocumentId: 'doc-1', totalPages: 2, extractedQuestions: 0, reviewRequired: 0,
        providerConfig: { pendingCaseStudyFragment: { startPage: 24, lastPage: 24, text: CASE_STUDY_PASSAGE, documentPageIds: ['page-24'], chainLength: 1 } },
      });
      // Batch resumes at page 30, not 25 — the run was re-started out of order.
      documentPage.findMany.mockResolvedValue([
        { id: 'page-30', pageNumber: 30, nativeText: 'plain text', pageImagePath: '/p30.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'An unrelated question on page 30.', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([{ question: { questionContent: 'An unrelated question on page 30.', type: 'SUBJECTIVE', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'ans', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-30', qaIssues: [] }]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 30, batchSize: 5 }), { params });

      // The stale fragment's text must NOT have been prepended.
      expect(structurePageQuestions).toHaveBeenCalledWith('An unrelated question on page 30.', { distrustEmpty: false });
      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ sourcePageStart: 30, sourcePageEnd: 30 }),
      }));
    });
  });

  describe('diagram image capture', () => {
    it('crops a detected region and attaches it to the single question saved from that page', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: null, pageImagePath: '/p1.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({
        provider: 'MATHPIX_OCR',
        rawText: 'A triangle is shown below. Find its area.',
        ocrConfidence: 0.91,
        diagramRegions: [{ x: 50, y: 60, width: 300, height: 220, type: 'diagram' }],
        ocrImagePath: '/private/page-1.jpg',
      });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Find the area of the triangle shown.', type: 'SUBJECTIVE', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'Area = 1/2 * base * height', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-diagram', qaIssues: [] },
      ]);
      question.create.mockResolvedValue({ id: 'q-diagram-1' });

      const { POST } = await import('./route');
      const response = (await POST(post({ startPage: 1, batchSize: 5 }), { params })) as Response;
      const data = await response.json();

      expect(response.status).toBe(200);
      // Every detected figure is captured up front under a page-derived file
      // name (not question-derived -- the question doesn't exist yet at
      // capture time), then linked to the question via a PageFigure update.
      expect(cropPageRegion).toHaveBeenCalledWith('book-1', 'run-1', '/private/page-1.jpg', 'pf-page-1-0.jpg', { x: 50, y: 60, width: 300, height: 220, type: 'diagram' });
      expect(pageFigure.create).toHaveBeenCalledWith({
        data: {
          bookId: 'book-1', documentPageId: 'page-1', pageNumber: 1,
          x: 50, y: 60, width: 300, height: 220,
          imageType: 'diagram',
          imageUrl: '/api/admin/books/book-1/ingestions/run-1/question-images/pf-page-1-0.jpg',
          orderIndex: 0,
        },
        select: { id: true },
      });
      expect(pageFigure.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['pf-page-1-0'] } },
        data: { questionId: 'q-diagram-1', matchedAutomatically: true },
      });
      expect(data.batch.saved).toBe(1);
    });

    it('captures every figure on a multi-question page but leaves it unassigned when OCR gave no text-line positions to place it by', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: null, pageImagePath: '/p1.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({
        provider: 'MATHPIX_OCR',
        rawText: 'Two questions on one page.',
        ocrConfidence: 0.9,
        diagramRegions: [{ x: 10, y: 10, width: 100, height: 100, type: 'diagram' }],
        textLines: [],
        ocrImagePath: '/private/page-1.jpg',
      });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: 'a1', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-q1', qaIssues: [] },
        { question: { questionContent: 'Q2', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: 'a2', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-q2', qaIssues: [] },
      ]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, batchSize: 5 }), { params });

      expect(question.create).toHaveBeenCalledTimes(2);
      // Captured regardless -- nothing about a multi-question page stops
      // the eager capture step.
      expect(cropPageRegion).toHaveBeenCalledWith('book-1', 'run-1', '/private/page-1.jpg', 'pf-page-1-0.jpg', { x: 10, y: 10, width: 100, height: 100, type: 'diagram' });
      expect(pageFigure.create).toHaveBeenCalledTimes(1);
      // But with no text-line positions to anchor either question, nothing
      // can be placed -- it stays unassigned (questionId: null), visible for
      // manual review rather than silently attached to the wrong question.
      expect(pageFigure.updateMany).not.toHaveBeenCalled();
    });

    it('attaches each figure on a multi-question page to the question directly above it', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: null, pageImagePath: '/p1.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({
        provider: 'MATHPIX_OCR',
        rawText: '1. Area under the parabola ... 2. Area of the ellipse ...',
        ocrConfidence: 0.9,
        diagramRegions: [
          { x: 60, y: 90, width: 200, height: 160, type: 'graph' },  // under Q1
          { x: 60, y: 520, width: 200, height: 160, type: 'graph' }, // under Q2
        ],
        textLines: [
          { top: 40, bottom: 64, text: '1. Find the area under the parabola' },
          { top: 400, bottom: 424, text: '2. Find the area of the ellipse region' },
        ],
        ocrImagePath: '/private/page-1.jpg',
      });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Find the area under the parabola $y^2=4x$', type: 'SUBJECTIVE', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 's1', tags: [], topic: '', method: '', printedNumber: '1', explanationType: 'FULL' }, contentHash: 'h-q1', qaIssues: [] },
        { question: { questionContent: 'Find the area of the ellipse region', type: 'SUBJECTIVE', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 's2', tags: [], topic: '', method: '', printedNumber: '2', explanationType: 'FULL' }, contentHash: 'h-q2', qaIssues: [] },
      ]);
      question.create.mockResolvedValueOnce({ id: 'q-a1' }).mockResolvedValueOnce({ id: 'q-a2' });

      const { POST } = await import('./route');
      const data = await (await POST(post({ startPage: 1, batchSize: 5 }), { params }) as Response).json();

      expect(cropPageRegion).toHaveBeenCalledWith('book-1', 'run-1', '/private/page-1.jpg', 'pf-page-1-0.jpg', { x: 60, y: 90, width: 200, height: 160, type: 'graph' });
      expect(cropPageRegion).toHaveBeenCalledWith('book-1', 'run-1', '/private/page-1.jpg', 'pf-page-1-1.jpg', { x: 60, y: 520, width: 200, height: 160, type: 'graph' });
      expect(pageFigure.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['pf-page-1-0'] } }, data: { questionId: 'q-a1', matchedAutomatically: true } });
      expect(pageFigure.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['pf-page-1-1'] } }, data: { questionId: 'q-a2', matchedAutomatically: true } });
      expect(data.batch.figuresMatchedToQuestion).toBe(2);
    });

    it('crops the figures of a page read from its own text from the rendered page, once, and files them under its question', async () => {
      const nativePage = () => {
        documentPage.findMany.mockResolvedValue([{ id: 'page-34', pageNumber: 34, nativeText: 'x'.repeat(80), pageImagePath: '/private/p34.png', processedImagePath: null, layoutData: {}, width: 1163, height: 1500 }]);
        getPageRawText.mockResolvedValueOnce({
          provider: 'NATIVE_TEXT', rawText: '12. The graph of the function f(x) = |x - 2| is', ocrConfidence: null,
          diagramRegions: [{ x: 174, y: 905, width: 189, height: 380, type: 'graph' }], textLines: [], ocrImagePath: '/private/p34.png', textLayer: null,
        });
        structurePageQuestions.mockResolvedValueOnce([{ question: { questionContent: 'The graph of the function $f(x) = |x - 2|$ is', type: 'SINGLE_CHOICE', difficulty: 'EASY', options: ['a', 'b', 'c', 'd'], correctAnswer: 'A', explanation: '', tags: [], topic: '', method: '', printedNumber: '12', explanationType: 'NONE' }, contentHash: 'h-graph', qaIssues: [] }]);
      };
      const { POST } = await import('./route');

      nativePage();
      pageFigure.count.mockResolvedValueOnce(0);
      question.create.mockResolvedValueOnce({ id: 'q-graph' });
      await POST(post({ startPage: 34, batchSize: 5 }), { params });
      expect(cropPageRegion).toHaveBeenCalledWith('book-1', 'run-1', '/private/p34.png', 'pf-page-34-0.jpg', { x: 174, y: 905, width: 189, height: 380, type: 'graph' });
      expect(pageFigure.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['pf-page-34-0'] } }, data: { questionId: 'q-graph', matchedAutomatically: true } });

      // Extracted again: the page already has its figures, so no second copy is cropped or filed.
      vi.clearAllMocks();
      nativePage();
      pageFigure.count.mockResolvedValueOnce(1);
      await POST(post({ startPage: 34, batchSize: 5, force: true }), { params });
      expect(cropPageRegion).not.toHaveBeenCalled();
      expect(pageFigure.create).not.toHaveBeenCalled();
    });

    it('stitches a figure captured on the passage page onto the resolved case-study question', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-24', pageNumber: 24, nativeText: null, pageImagePath: '/p24.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
        { id: 'page-25', pageNumber: 25, nativeText: null, pageImagePath: '/p25.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText
        .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_PASSAGE, ocrConfidence: 0.9, diagramRegions: [{ x: 20, y: 20, width: 150, height: 150, type: 'chart' }], ocrImagePath: '/private/page-24.jpg' })
        .mockResolvedValueOnce({ provider: 'MATHPIX_OCR', rawText: CASE_STUDY_SUBQUESTIONS, ocrConfidence: 0.92, diagramRegions: [], ocrImagePath: '/private/page-25.jpg' });
      structurePageQuestions.mockResolvedValueOnce([{ question: { questionContent: `${CASE_STUDY_PASSAGE}\n\n${CASE_STUDY_SUBQUESTIONS}`, type: 'CASE_STUDY', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'combined solution', tags: [], topic: 'Relations and Functions', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-cs-img', qaIssues: [] }]);
      question.create.mockResolvedValue({ id: 'q-cs-1' });

      const { POST } = await import('./route');
      await POST(post({ startPage: 24, batchSize: 5 }), { params });

      // The chart is captured on page 24 (the passage page) the moment that
      // page is processed -- before the fragment even resolves -- but must
      // still end up linked to the single Question row saved once the
      // fragment resolves on page 25.
      expect(cropPageRegion).toHaveBeenCalledWith('book-1', 'run-1', '/private/page-24.jpg', 'pf-page-24-0.jpg', { x: 20, y: 20, width: 150, height: 150, type: 'chart' });
      expect(pageFigure.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['pf-page-24-0'] } },
        data: { questionId: 'q-cs-1', matchedAutomatically: true },
      });
    });

    it('backfills a figure onto the pre-existing question it duplicates, instead of dropping it', async () => {
      // Re-running extraction on a page whose question already exists (e.g.
      // to pick up figures for the first time under this capture-all
      // pipeline) must not drop the figure just because the question itself
      // was a no-op duplicate.
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: null, pageImagePath: '/p1.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({
        provider: 'MATHPIX_OCR',
        rawText: 'A triangle is shown below. Find its area.',
        ocrConfidence: 0.91,
        diagramRegions: [{ x: 50, y: 60, width: 300, height: 220, type: 'diagram' }],
        ocrImagePath: '/private/page-1.jpg',
      });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Find the area of the triangle shown.', type: 'SUBJECTIVE', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'Area = 1/2 * base * height', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-dup', qaIssues: [] },
      ]);
      // This content already exists as a real Question row.
      question.findMany.mockResolvedValueOnce([{ contentHash: 'hash-dup' }]);
      question.findFirst.mockResolvedValueOnce({ id: 'q-existing', _count: { pageFigures: 0 } });

      const { POST } = await import('./route');
      const data = await (await POST(post({ startPage: 1, batchSize: 5 }), { params }) as Response).json();

      expect(question.create).not.toHaveBeenCalled();
      expect(data.batch.duplicates).toBe(1);
      expect(pageFigure.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['pf-page-1-0'] } },
        data: { questionId: 'q-existing', matchedAutomatically: true },
      });
    });

    it('does not pile a figure onto a duplicate question that already has one', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: null, pageImagePath: '/p1.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({
        provider: 'MATHPIX_OCR',
        rawText: 'A triangle is shown below. Find its area.',
        ocrConfidence: 0.91,
        diagramRegions: [{ x: 50, y: 60, width: 300, height: 220, type: 'diagram' }],
        ocrImagePath: '/private/page-1.jpg',
      });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Find the area of the triangle shown.', type: 'SUBJECTIVE', difficulty: 'MEDIUM', options: [], correctAnswer: '', explanation: 'Area = 1/2 * base * height', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-dup2', qaIssues: [] },
      ]);
      question.findMany.mockResolvedValueOnce([{ contentHash: 'hash-dup2' }]);
      question.findFirst.mockResolvedValueOnce({ id: 'q-existing-2', _count: { pageFigures: 1 } });

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, batchSize: 5 }), { params });

      expect(pageFigure.updateMany).not.toHaveBeenCalled();
    });

    it('logs and continues when a crop fails, without failing the batch', async () => {
      documentPage.findMany.mockResolvedValue([
        { id: 'page-1', pageNumber: 1, nativeText: null, pageImagePath: '/p1.png', processedImagePath: null, layoutData: { requiresVisionSegmentation: true } },
      ]);
      getPageRawText.mockResolvedValueOnce({
        provider: 'MATHPIX_OCR',
        rawText: 'A figure is shown below.',
        ocrConfidence: 0.9,
        diagramRegions: [{ x: 10, y: 10, width: 100, height: 100, type: 'diagram' }],
        ocrImagePath: '/private/page-1.jpg',
      });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: 'a1', tags: [], topic: '', method: '', printedNumber: '', explanationType: 'FULL' }, contentHash: 'hash-q1', qaIssues: [] },
      ]);
      cropPageRegion.mockRejectedValueOnce(new Error('crop script exited with code 1'));

      const { POST } = await import('./route');
      const response = (await POST(post({ startPage: 1, batchSize: 5 }), { params })) as Response;
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(question.create).toHaveBeenCalledTimes(1);
      // The crop failed, so no PageFigure row was ever created for it --
      // nothing to link to the question, and the question itself still saves.
      expect(pageFigure.create).not.toHaveBeenCalled();
      expect(pageFigure.updateMany).not.toHaveBeenCalled();
      expect(data.batch.saved).toBe(1);
      expect(data.batch.failures).toEqual([]);
    });
  });

  describe('with a confirmed chapter manifest', () => {
    const manifestChapter = {
      id: 'ch-vec', name: 'Vector Algebra', topic: 'Vector Algebra',
      startPage: 1, endPage: 20, manifestConfirmedAt: new Date(),
      exercises: [{
        id: 'sec-mcq', sectionType: 'MCQ', startPage: 1, endPage: 5,
        inlineAnswers: false, noAnswers: false,
        answerKeyStartPage: null, answerKeyEndPage: null, solutionsStartPage: null, solutionsEndPage: null,
      }],
    };

    it('files questions under the manifest chapter by page range and sets distrustEmpty inside a section', async () => {
      loadConfirmedChapters.mockResolvedValue([manifestChapter]);
      documentPage.findMany.mockResolvedValue([
        { id: 'page-3', pageNumber: 3, nativeText: 'text', pageImagePath: '/p3.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page three text', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([
        { question: { questionContent: 'Q1', type: 'SUBJECTIVE', difficulty: 'EASY', options: [], correctAnswer: '', explanation: '', explanationType: 'NONE', tags: [], topic: 'a wrong guess the LLM made', method: '', printedNumber: '' }, contentHash: 'hash-m1', qaIssues: [] },
      ]);

      const { POST } = await import('./route');
      const data = await (await POST(post({ startPage: 3, batchSize: 5 }), { params }) as Response).json();

      // structurePageQuestions was told to distrust an empty result.
      expect(structurePageQuestions).toHaveBeenCalledWith('page three text', { distrustEmpty: true });
      // The question is filed under the manifest chapter, not the LLM's topic guess.
      expect(question.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ topic: 'Vector Algebra', bookChapterId: 'ch-vec' }),
      }));
      // ...and under the exercise whose pages contain it.
      expect(question.create.mock.calls[0][0].data.bookExerciseId).toBe('sec-mcq');
      // No lightweight chapter was created from the discarded topic guess.
      expect(bookChapter.create).not.toHaveBeenCalled();
      expect(data.batch.manifestFiled).toBe(1);
      expect(data.batch.distrustEmptyPages).toBe(1);
    });

    it('bounds the page window and completion check to endPage (per-chapter extraction)', async () => {
      loadConfirmedChapters.mockResolvedValue([]);
      documentPage.findMany.mockResolvedValue([
        { id: 'page-334', pageNumber: 334, nativeText: 'text', pageImagePath: '/p334.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'chapter page', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([]);

      const { POST } = await import('./route');
      await POST(post({ startPage: 334, endPage: 363, batchSize: 5 }), { params });

      // The page query is capped at endPage.
      expect(documentPage.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ pageNumber: { gte: 334, lte: 363 } }),
      }));
    });

    it('reports complete once the last processed page reaches endPage', async () => {
      loadConfirmedChapters.mockResolvedValue([]);
      documentPage.findMany.mockResolvedValue([
        { id: 'page-363', pageNumber: 363, nativeText: 'text', pageImagePath: '/p363.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'last chapter page', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([]);
      documentPage.count.mockResolvedValue(0);

      const { POST } = await import('./route');
      const data = await (await POST(post({ startPage: 360, endPage: 363, batchSize: 5 }), { params }) as Response).json();
      expect(data.complete).toBe(true);
      expect(data.nextStartPage).toBeNull();
    });

    it('excludes a confirmed answer-key / solutions listing page from the page query', async () => {
      loadConfirmedChapters.mockResolvedValue([{
        ...manifestChapter,
        exercises: [{
          id: 'sec-mcq', sectionType: 'MCQ', startPage: 1, endPage: 5,
          inlineAnswers: false, noAnswers: false,
          answerKeyStartPage: 7, answerKeyEndPage: 7,
          solutionsStartPage: 8, solutionsEndPage: 9,
        }],
      }]);
      documentPage.findMany.mockResolvedValue([]);
      documentPage.count.mockResolvedValue(0);

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, endPage: 20, batchSize: 5 }), { params });

      // Pages 7 (answer key) and 8-9 (solutions) are inside the chapter but in
      // no question section -> pure listing pages, kept out of extraction.
      expect(documentPage.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          pageNumber: expect.objectContaining({ notIn: [7, 8, 9] }),
        }),
      }));
    });

    it('re-picks COMPLETED zero-question pages inside a confirmed section on a per-chapter extraction', async () => {
      loadConfirmedChapters.mockResolvedValue([manifestChapter]);
      documentPage.findMany.mockResolvedValue([]);
      documentPage.count.mockResolvedValue(0);

      const { POST } = await import('./route');
      await POST(post({ startPage: 1, endPage: 20, batchSize: 5 }), { params });

      // Not-force + endPage set -> the page query also matches already-COMPLETED
      // pages that produced 0 questions but sit in the MCQ section (pages 1-5).
      expect(documentPage.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { status: { not: 'COMPLETED' } },
            { status: 'COMPLETED', detectedQuestions: 0, pageNumber: { in: [1, 2, 3, 4, 5] } },
          ],
        }),
      }));
    });

    it('reports pages inside a section that still produced no questions as emptySectionPages', async () => {
      loadConfirmedChapters.mockResolvedValue([manifestChapter]);
      documentPage.findMany.mockResolvedValue([
        { id: 'page-4', pageNumber: 4, nativeText: 'text', pageImagePath: '/p4.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page four text', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([]);

      const { POST } = await import('./route');
      const data = await (await POST(post({ startPage: 1, endPage: 20, batchSize: 5 }), { params }) as Response).json();

      expect(data.batch.emptySectionPages).toEqual([4]);
    });

    it('does not set distrustEmpty for a page outside every confirmed section', async () => {
      loadConfirmedChapters.mockResolvedValue([manifestChapter]);
      documentPage.findMany.mockResolvedValue([
        { id: 'page-9', pageNumber: 9, nativeText: 'text', pageImagePath: '/p9.png', processedImagePath: null, layoutData: null },
      ]);
      getPageRawText.mockResolvedValueOnce({ provider: 'NATIVE_TEXT', rawText: 'page nine text', ocrConfidence: null });
      structurePageQuestions.mockResolvedValueOnce([]);

      const { POST } = await import('./route');
      const data = await (await POST(post({ startPage: 9, batchSize: 5 }), { params }) as Response).json();

      expect(structurePageQuestions).toHaveBeenCalledWith('page nine text', { distrustEmpty: false });
      expect(data.batch.distrustEmptyPages).toBe(0);
    });
  });
});
