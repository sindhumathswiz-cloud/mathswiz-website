'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarClock, CheckCircle2, ClipboardCheck, GitCompareArrows, Image as ImageIcon, ListTree, Layers, Loader2, Plus, Scale, ScanText, Search, Sparkles } from 'lucide-react';
import { describePageList } from '@/lib/page-parity';
import PageImageImport from './PageImageImport';

type CatalogBook = {
  id: string;
  title: string;
  author: string | null;
  publisher: string | null;
  edition: string | null;
  publicationYear: number | null;
  isbn: string | null;
  board: string | null;
  className: string;
  _count: { chapters: number; questions: number; ingestionRuns: number };
  confirmedChapters: number;
  // When set, students of this class can read the book in My Books (and its pages are never cleaned up).
  smartbookPublishedAt: string | null;
  ingestionRuns: Array<{ id: string; status: string; stage: string; progress: number; totalPages: number | null; processedPages: number; extractedQuestions: number; reviewRequired: number; providerConfig: { sourceProfile?: string } | null; errorMessage: string | null }>;
};

const emptyForm = { title: '', author: '', publisher: '', edition: '', publicationYear: '', isbn: '', board: '', className: 'Class 11' };

export default function BookCatalogClient() {
  const router = useRouter();
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingBookId, setUploadingBookId] = useState<string | null>(null);
  // The book whose page-image import dialog is open (screenshots or photos of its pages instead of a PDF).
  const [importingImagesFor, setImportingImagesFor] = useState<CatalogBook | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{ percent: number; bytesUploaded: number; totalBytes: number; resumed: boolean } | null>(null);
  const [renderingBookId, setRenderingBookId] = useState<string | null>(null);
  const [extractingBookId, setExtractingBookId] = useState<string | null>(null);
  const [benchmarkingKey, setBenchmarkingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [publishingBookId, setPublishingBookId] = useState<string | null>(null);

  async function setSmartbook(book: CatalogBook, publish: boolean) {
    if (publish && !confirm(`Publish "${book.title}" to students? Students in ${book.className} will be able to read the whole book, page by page, in My Books, and its pages will no longer be cleaned up after 60 days.`)) return;
    setPublishingBookId(book.id);
    try {
      const response = await fetch(`/api/admin/books/${book.id}/smartbook`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ publish }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not change whether the book is published');
      setMessage({ kind: 'success', text: publish ? `"${book.title}" is published to ${book.className} students.` : `"${book.title}" is no longer published to students.` });
      await loadBooks();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not change whether the book is published' });
    } finally {
      setPublishingBookId(null);
    }
  }

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/books${query ? `?query=${encodeURIComponent(query)}` : ''}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load books');
      setBooks(data.books || []);
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not load books' });
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { void loadBooks(); }, [loadBooks]);

  async function registerBook(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch('/api/admin/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not register book');
      setForm(emptyForm);
      setMessage({ kind: 'success', text: 'Book registered. It is ready for chapter mapping and PDF ingestion.' });
      await loadBooks();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not register book' });
    } finally {
      setSaving(false);
    }
  }

  // Large books (up to 250MB) over an unstable connection shouldn't have to
  // restart from byte zero on every dropped request -- the PDF is sent as a
  // sequence of small chunks instead of one giant POST. A chunk that fails
  // is retried on its own (a few seconds of lost work, not the whole file),
  // and if the admin gives up and reselects the exact same file later, the
  // server recognizes the still-in-progress session (keyed on book + admin
  // + file name + size) and resumes from wherever it left off rather than
  // starting over. See /api/admin/books/[id]/upload-sessions* and
  // lib/book-storage.ts's chunk helpers for the server side of this.
  const MAX_CHUNK_RETRIES = 5;

  async function uploadChunkWithRetry(bookId: string, sessionId: string, index: number, chunk: Blob, totalBytes: number) {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < MAX_CHUNK_RETRIES; attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(1000 * 2 ** attempt, 10_000)));
      try {
        const response = await fetch(`/api/admin/books/${bookId}/upload-sessions/${sessionId}/chunks/${index}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: chunk,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Chunk ${index + 1} failed`);
        setUploadProgress({ percent: Math.round((data.bytesReceived / totalBytes) * 100), bytesUploaded: data.bytesReceived, totalBytes, resumed: false });
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Chunk upload failed');
      }
    }
    throw lastError || new Error(`Chunk ${index + 1} failed after ${MAX_CHUNK_RETRIES} attempts`);
  }

  // Renders every page of the stored PDF (images + selectable text), batch by
  // batch, and reports whether the pages held now match the PDF's page count.
  // Shared by the upload flow (so a book is page-for-page in the library as
  // soon as it is uploaded) and the Resume button.
  async function renderAllPages(bookId: string, title: string, runId: string, totalPages: number, firstPage: number | null) {
    // null = let the server resume at the first page that has no image yet.
    let startPage: number | null = firstPage;
    let parity: { matches: boolean; pagesHeld: number; missingPages: number[]; missingImagePages: number[]; unexpectedPages: number[] } | null = null;
    while (startPage === null || startPage <= totalPages) {
      setMessage({ kind: 'success', text: `Rendering ${title}${startPage ? `: pages ${startPage}-${Math.min(totalPages, startPage + 19)}` : ''} of ${totalPages}…` });
      const response = await fetch(`/api/admin/books/${bookId}/ingestions/${runId}/render-pages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(startPage ? { startPage } : {}), batchSize: 20 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Page rendering failed');
      if (data.parity) parity = data.parity;
      if (data.complete || !data.nextStartPage) break;
      startPage = data.nextStartPage;
    }
    return parity;
  }

  function parityMessage(title: string, totalPages: number, parity: Awaited<ReturnType<typeof renderAllPages>>) {
    if (!parity || parity.matches) return { kind: 'success' as const, text: `${title}: all ${totalPages} pages match the PDF page for page. The extracted pages are kept as a draft for 60 days.` };
    const gaps = [
      parity.missingPages.length ? `missing pages ${describePageList(parity.missingPages)}` : '',
      parity.missingImagePages.length ? `no image for pages ${describePageList(parity.missingImagePages)}` : '',
      parity.unexpectedPages.length ? `unexpected pages ${describePageList(parity.unexpectedPages)}` : '',
    ].filter(Boolean).join('; ');
    return { kind: 'error' as const, text: `${title}: ${parity.pagesHeld} of ${totalPages} pages rendered (${gaps}). Use Resume page rendering to fill the gaps.` };
  }

  async function uploadBookPdf(bookId: string, file: File | null) {
    if (!file) return;
    setUploadingBookId(bookId);
    setMessage(null);
    setUploadProgress({ percent: 0, bytesUploaded: 0, totalBytes: file.size, resumed: false });
    try {
      const sessionResponse = await fetch(`/api/admin/books/${bookId}/upload-sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, fileSize: file.size }),
      });
      const sessionData = await sessionResponse.json();
      if (!sessionResponse.ok) throw new Error(sessionData.error || 'Could not start upload');
      const session = sessionData.session as { id: string; chunkSize: number; totalChunks: number; receivedChunkCount: number };

      if (sessionData.resumed && session.receivedChunkCount > 0) {
        setMessage({ kind: 'success', text: `Resuming a previous upload of this file from ${Math.round((session.receivedChunkCount / session.totalChunks) * 100)}%…` });
        setUploadProgress({ percent: Math.round((session.receivedChunkCount * session.chunkSize / file.size) * 100), bytesUploaded: session.receivedChunkCount * session.chunkSize, totalBytes: file.size, resumed: true });
      }

      for (let index = session.receivedChunkCount; index < session.totalChunks; index++) {
        const start = index * session.chunkSize;
        const end = Math.min(start + session.chunkSize, file.size);
        await uploadChunkWithRetry(bookId, session.id, index, file.slice(start, end), file.size);
      }

      setMessage({ kind: 'success', text: 'Upload complete. Storing and verifying the PDF…' });
      const finalizeResponse = await fetch(`/api/admin/books/${bookId}/upload-sessions/${session.id}/finalize`, { method: 'POST' });
      const finalizeData = await finalizeResponse.json();
      if (!finalizeResponse.ok) throw new Error(finalizeData.error || 'Could not finalize the upload');

      setMessage({ kind: 'success', text: 'The original PDF is stored privately. Building its page inventory…' });
      const inventoryResponse = await fetch(`/api/admin/books/${bookId}/ingestions/${finalizeData.ingestionRun.id}/inventory`, { method: 'POST' });
      const inventoryData = await inventoryResponse.json();
      if (!inventoryResponse.ok) throw new Error(inventoryData.error || 'PDF stored, but page inventory failed');
      const totalPages = inventoryData.inventory.totalPages as number;
      setMessage({ kind: 'success', text: `PDF ready: ${totalPages} pages, ${inventoryData.inventory.sourceProfile.replaceAll('_', ' ').toLowerCase()} profile. Rendering every page…` });
      // The book is rendered page for page as part of the upload, so it can be
      // read and selected from straight away. A failure here leaves the stored
      // PDF and the completed batches intact; Resume page rendering continues.
      const title = books.find((b) => b.id === bookId)?.title ?? 'This book';
      setRenderingBookId(bookId);
      try {
        const parity = await renderAllPages(bookId, title, finalizeData.ingestionRun.id, totalPages, 1);
        setMessage(parityMessage(title, totalPages, parity));
      } catch (renderError) {
        setMessage({ kind: 'error', text: `PDF stored (${totalPages} pages), but rendering stopped: ${renderError instanceof Error ? renderError.message : 'page rendering failed'} Use Resume page rendering to continue.` });
      } finally {
        setRenderingBookId(null);
      }
    } catch (error) {
      setMessage({ kind: 'error', text: `${error instanceof Error ? error.message : 'Could not upload PDF'}. Reselect the same file to resume where it left off.` });
    } finally {
      // Refresh on BOTH outcomes -- the PDF upload itself can succeed and
      // create a real ingestion run even when the very next step (page
      // inventory) fails, and this list previously only reloaded on the
      // full-success path. That silently left a FAILED run invisible: the
      // card kept showing 0 imports, so re-uploading the same file looked
      // like the only option -- which just hits the duplicate-PDF guard
      // instead of surfacing the real, retriable failure.
      await loadBooks();
      setUploadingBookId(null);
      setUploadProgress(null);
    }
  }

  async function retryInventory(book: CatalogBook) {
    const run = book.ingestionRuns[0];
    if (!run) return;
    setUploadingBookId(book.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/books/${book.id}/ingestions/${run.id}/inventory`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Page inventory failed');
      setMessage({ kind: 'success', text: `PDF ready: ${data.inventory.totalPages} pages, ${data.inventory.sourceProfile.replaceAll('_', ' ').toLowerCase()} profile.` });
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Page inventory failed' });
    } finally {
      await loadBooks();
      setUploadingBookId(null);
    }
  }

  async function renderBookPages(book: CatalogBook) {
    const run = book.ingestionRuns[0];
    if (!run?.totalPages) return;
    setRenderingBookId(book.id);
    setMessage(null);
    try {
      const parity = await renderAllPages(book.id, book.title, run.id, run.totalPages, null);
      const summary = parityMessage(book.title, run.totalPages, parity);
      if (summary.kind === 'error') { setMessage(summary); await loadBooks(); return; }
      setMessage({ kind: 'success', text: `${book.title}: all ${run.totalPages} pages match the PDF and were archived and structurally analysed. Taking you to the chapter manifest…` });
      // Confirming (or at least reviewing) the chapter manifest here -- not
      // straight to "Extract questions" -- is what makes distrustEmpty work
      // (see structure-questions.ts): extraction only knows a page is safe to
      // retry on a confidently-empty result when a confirmed manifest section
      // covers it. Skipping this step is exactly how a real 12-question page
      // (Xam Idea Class 12, p.479) silently extracted as zero.
      router.push(`/admin/question-bank/books/${book.id}/manifest`);
    } catch (error) {
      setMessage({ kind: 'error', text: `${error instanceof Error ? error.message : 'Page rendering failed'} Completed batches were preserved; use Resume page rendering to continue.` });
      await loadBooks();
    } finally {
      setRenderingBookId(null);
    }
  }

  // Runs right after extraction: for every freshly-saved DRAFT question that
  // already passed deterministic QA (STRUCTURALLY_VALID), independently
  // re-derives its answer and auto-approves it on a "verified" verdict --
  // the user's explicit call that extraction should validate and approve
  // correct questions automatically. An "issue" verdict (or an LLM error)
  // never approves; it's flagged into the review queue instead. Looped
  // (bounded) since one call only processes up to 50 candidates and a whole
  // book can extract far more than that.
  async function autoVerifyAndApprove(bookId: string): Promise<{ approved: number; flagged: number; errored: number }> {
    let approved = 0, flagged = 0, errored = 0;
    for (let i = 0; i < 20; i++) {
      const res = await fetch(`/api/admin/books/${bookId}/verify-mathematics`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apply: true, limit: 50 }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) break;
      approved += data.verified ?? 0;
      flagged += data.flagged ?? 0;
      errored += data.errored ?? 0;
      if ((data.candidatesProcessed ?? 0) === 0) break;
    }
    return { approved, flagged, errored };
  }

  async function extractBookQuestions(book: CatalogBook) {
    const run = book.ingestionRuns[0];
    if (!run?.processedPages) return;
    setExtractingBookId(book.id);
    setMessage(null);
    let startPage = 1;
    let totalSaved = 0;
    let totalDuplicates = 0;
    let totalNeedsReview = 0;
    // The server's own retry logic loops back to earlier FAILED pages (up to
    // its own bounded retry budget) rather than this client resetting
    // startPage itself — see extract-questions/route.ts. This just collects
    // every per-page failure message across the whole run so it's visible
    // instead of silently dropped, which is what let the Mathpix
    // include_line_data bug run undetected across an entire book earlier.
    const allFailures: string[] = [];
    let permanentFailures = 0;
    try {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const response = await fetch(`/api/admin/books/${book.id}/ingestions/${run.id}/extract-questions`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ startPage, batchSize: 5 }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Question extraction failed');
        totalSaved += data.batch.saved || 0;
        totalDuplicates += data.batch.duplicates || 0;
        totalNeedsReview += data.batch.needsReview || 0;
        if (Array.isArray(data.batch.failures) && data.batch.failures.length > 0) allFailures.push(...data.batch.failures);
        if (typeof data.permanentFailures === 'number') permanentFailures = data.permanentFailures;
        setMessage({ kind: 'success', text: `Extracting ${book.title}: ${totalSaved} question${totalSaved === 1 ? '' : 's'} saved as drafts so far${data.batch.endPage ? ` (through page ${data.batch.endPage})` : ''}${allFailures.length ? `, ${allFailures.length} page failure${allFailures.length === 1 ? '' : 's'} so far` : ''}…` });
        if (data.complete || !data.nextStartPage) break;
        startPage = data.nextStartPage;
      }
      const summaryParts = [
        `${book.title}: extraction complete, ${totalSaved} new draft question${totalSaved === 1 ? '' : 's'} saved`,
        `(${totalDuplicates} duplicate${totalDuplicates === 1 ? '' : 's'} skipped, ${totalNeedsReview} flagged for review)`,
      ];
      if (permanentFailures > 0) {
        summaryParts.push(`${permanentFailures} page${permanentFailures === 1 ? '' : 's'} still failed after retries: ${allFailures.slice(-5).join('; ')}${allFailures.length > 5 ? '…' : ''}`);
      } else if (allFailures.length > 0) {
        summaryParts.push(`(${allFailures.length} page failure${allFailures.length === 1 ? '' : 's'} recovered on retry)`);
      }
      if (totalSaved > 0) {
        setMessage({ kind: 'success', text: `${summaryParts.join(' ')} Verifying and auto-approving the correct ones…` });
        const { approved, flagged, errored } = await autoVerifyAndApprove(book.id);
        summaryParts.push(approved || flagged || errored
          ? `${approved} auto-approved (independently re-derived and confirmed correct), ${flagged} flagged for review${errored ? `, ${errored} pending retry (provider limit)` : ''}.`
          : 'Review new drafts in the Question Bank before approving.');
      } else {
        summaryParts.push('Review new drafts in the Question Bank before approving.');
      }
      setMessage({ kind: permanentFailures > 0 ? 'error' : 'success', text: summaryParts.join(' ') });
      await loadBooks();
    } catch (error) {
      setMessage({ kind: 'error', text: `${error instanceof Error ? error.message : 'Question extraction failed'} Completed pages were preserved; use Extract questions again to resume.` });
      await loadBooks();
    } finally {
      setExtractingBookId(null);
    }
  }

  async function benchmarkBook(book: CatalogBook, provider: 'GEMINI_VISION' | 'MATHPIX_OCR') {
    const run = book.ingestionRuns[0];
    if (!run?.processedPages) return;
    const key = `${book.id}:${provider}`;
    setBenchmarkingKey(key);
    setMessage(null);
    try {
      const summaryResponse = await fetch(`/api/admin/books/${book.id}/ingestions/${run.id}/layout-summary`);
      const summaryData = await summaryResponse.json();
      if (!summaryResponse.ok) throw new Error(summaryData.error || 'Could not load layout summary');
      const pageNumber = summaryData.summary.visionRequiredPages?.[0] || 1;
      const response = await fetch(`/api/admin/books/${book.id}/ingestions/${run.id}/benchmarks`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider, pageNumber }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Provider benchmark failed');
      const metrics = Object.entries(data.benchmark.metrics || {}).slice(0, 5).map(([name, value]) => `${name.replaceAll(/([A-Z])/g, ' $1').toLowerCase()}: ${String(value)}`).join(', ');
      setMessage({ kind: 'success', text: `${provider.replaceAll('_', ' ')} benchmark completed on page ${pageNumber} in ${data.benchmark.latencyMs} ms. ${metrics}` });
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Provider benchmark failed' });
    } finally {
      setBenchmarkingKey(null);
    }
  }

  const anyBusy = renderingBookId !== null || extractingBookId !== null || benchmarkingKey !== null;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 dark:bg-surface-muted dark:text-white">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <Link href="/admin/question-bank" className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-indigo-600 dark:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Question Bank</Link>
            <h1 className="font-display text-3xl font-semibold text-foreground">Book Ingestion Library</h1>
            <p className="mt-2 max-w-2xl text-muted-ink">Register each exact edition before uploading its PDF. This preserves question, answer and source-page lineage.</p>
            <p className="mt-1 text-sm font-semibold text-amber-800 dark:text-amber-300">Pilot mode: no new paid subscription required yet.</p>
          </div>
          <nav aria-label="Book pipeline pages" className="flex flex-wrap gap-1 md:justify-end">
            <Link href="/admin/question-bank/review-queue" className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-surface-muted transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80 motion-reduce:transition-none">
              <ClipboardCheck className="h-4 w-4 text-brand" aria-hidden="true" /> Review queue
            </Link>
            <Link href="/admin/question-bank/drafts" className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-surface-muted transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80 motion-reduce:transition-none">
              <CalendarClock className="h-4 w-4 text-brand" aria-hidden="true" /> Extracted drafts
            </Link>
            <Link href="/admin/question-bank/provider-pilot" className="inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-surface-muted transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80 motion-reduce:transition-none">
              <Scale className="h-4 w-4 text-brand" aria-hidden="true" /> Provider pilot
            </Link>
          </nav>
        </header>

        {message && <div className={`rounded-xl border px-4 py-3 font-semibold ${message.kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{message.text}</div>}

        <section className="grid gap-7 lg:grid-cols-[380px_1fr]">
          <form onSubmit={registerBook} className="h-fit space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-surface dark:border-white/10">
            <h2 className="font-display flex items-center gap-2 text-xl font-black"><Plus className="h-5 w-5 text-indigo-600 dark:text-brand" /> Register a book</h2>
            <label className="block text-sm font-bold">Title *<input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 dark:border-white/10" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-bold">Class *<select value={form.className} onChange={e => setForm({ ...form, className: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 dark:border-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><option>Class 11</option><option>Class 12</option></select></label>
              <label className="block text-sm font-bold">Board<input value={form.board} onChange={e => setForm({ ...form, board: e.target.value })} placeholder="CBSE" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 dark:border-white/10" /></label>
            </div>
            {(['author', 'publisher', 'edition', 'isbn'] as const).map(field => <label key={field} className="block text-sm font-bold capitalize">{field}<input value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 dark:border-white/10" /></label>)}
            <label className="block text-sm font-bold">Publication year<input type="number" value={form.publicationYear} onChange={e => setForm({ ...form, publicationYear: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 dark:border-white/10" /></label>
            <button disabled={saving} className="app-primary w-full">{saving ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" /> : <BookOpen className="h-5 w-5" />} Register edition</button>
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white shadow-sm dark:bg-surface dark:border-white/10">
            <div className="flex items-center gap-3 border-b border-slate-200 p-5 dark:border-white/10">
              <Search className="h-5 w-5 text-slate-400 dark:text-slate-500" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search title, author, publisher or ISBN" className="w-full outline-none" />
            </div>
            <div className="divide-y divide-slate-100">
              {loading && <div className="flex justify-center p-12"><Loader2 className="h-7 w-7 animate-spin text-indigo-600 dark:text-brand motion-reduce:animate-none" /></div>}
              {!loading && books.length === 0 && <div className="p-12 text-center text-slate-500 dark:text-slate-400">No books registered yet.</div>}
              {!loading && books.map(book => (
                <article key={book.id} className="p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div>
                      <div className="mb-2 flex flex-wrap gap-2"><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-700 dark:text-brand dark:bg-brand/10">{book.className}</span>{book.board && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-white/5">{book.board}</span>}</div>
                      <h3 className="font-display text-xl font-black">{book.title}</h3>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{[book.author, book.publisher, book.edition, book.publicationYear].filter(Boolean).join(', ') || 'Edition details not supplied'}</p>
                      {book.isbn && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">ISBN {book.isbn}</p>}
                    </div>
                    <dl className="grid grid-cols-3 gap-x-5 text-sm text-muted-ink">
                      <div><dd className="font-display text-xl font-semibold tabular-nums text-foreground">{book._count.chapters}</dd><dt>chapters</dt></div>
                      <div><dd className="font-display text-xl font-semibold tabular-nums text-foreground">{book._count.questions}</dd><dt>questions</dt></div>
                      <div><dd className="font-display text-xl font-semibold tabular-nums text-foreground">{book._count.ingestionRuns}</dd><dt>imports</dt></div>
                    </dl>
                  </div>
                  {book.ingestionRuns[0] && book.ingestionRuns[0].status !== 'FAILED' && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Latest import: {book.ingestionRuns[0].stage.charAt(0) + book.ingestionRuns[0].stage.slice(1).toLowerCase().replaceAll('_', ' ')} ({Math.round(book.ingestionRuns[0].progress)}%)
                      {book.ingestionRuns[0].totalPages && <span className="border-l border-emerald-700/30 pl-2 dark:border-emerald-400/30">{book.ingestionRuns[0].totalPages} pages</span>}
                      {book.ingestionRuns[0].extractedQuestions > 0 && <span className="border-l border-emerald-700/30 pl-2 dark:border-emerald-400/30">{book.ingestionRuns[0].extractedQuestions} draft questions</span>}
                      {book.ingestionRuns[0].reviewRequired > 0 && <span className="border-l border-emerald-700/30 pl-2 text-amber-700 dark:border-emerald-400/30 dark:text-amber-400">{book.ingestionRuns[0].reviewRequired} need review</span>}
                      {book.ingestionRuns[0].providerConfig?.sourceProfile && <span className="border-l border-emerald-700/30 pl-2 dark:border-emerald-400/30">{book.ingestionRuns[0].providerConfig.sourceProfile.replaceAll('_', ' ').toLowerCase()}</span>}
                    </div>
                  )}
                  {book.ingestionRuns[0]?.status === 'FAILED' && !book.ingestionRuns[0].totalPages && (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm dark:bg-red-500/10 dark:border-red-500/20">
                      <p className="font-black text-red-800">Page inventory failed for the last uploaded PDF.</p>
                      {book.ingestionRuns[0].errorMessage && <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap font-mono text-xs text-red-700 dark:text-red-400">{book.ingestionRuns[0].errorMessage}</p>}
                      <button onClick={() => void retryInventory(book)} disabled={anyBusy || uploadingBookId === book.id} className="mt-2 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-black text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                        {uploadingBookId === book.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : null} Retry page inventory
                      </button>
                    </div>
                  )}
                  <div className="mt-4 border-t border-slate-100 pt-4 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <label className={`app-secondary cursor-pointer whitespace-nowrap focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${uploadingBookId ? 'pointer-events-none opacity-60' : ''}`}>
                        {uploadingBookId === book.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Plus className="h-4 w-4" />}
                        {uploadingBookId === book.id ? (uploadProgress ? `Uploading ${uploadProgress.percent}%…` : 'Starting upload…') : 'Upload whole PDF'}
                        <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={event => { void uploadBookPdf(book.id, event.target.files?.[0] || null); event.currentTarget.value = ''; }} />
                      </label>
                      <button type="button" disabled={Boolean(uploadingBookId)} onClick={() => setImportingImagesFor(book)} data-testid={`import-images-${book.id}`} className="app-secondary whitespace-nowrap">
                        <ImageIcon className="h-4 w-4" /> Import page images
                      </button>
                      <span className="text-xs text-slate-500 dark:text-slate-400">Private storage. A PDF or page images, up to 250 MB; an interrupted upload resumes on its own.</span>
                    </div>
                    {uploadingBookId === book.id && uploadProgress && (
                      <div className="mt-3">
                        <div className="h-2 w-full max-w-sm overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                          <div className="h-full rounded-full bg-indigo-600 dark:bg-brand transition duration-300" style={{ width: `${uploadProgress.percent}%` }} />
                        </div>
                        <p className="mt-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                          {(uploadProgress.bytesUploaded / 1024 / 1024).toFixed(1)} MB / {(uploadProgress.totalBytes / 1024 / 1024).toFixed(1)} MB
                          {uploadProgress.resumed ? ', resumed from a previous attempt' : ''}
                        </p>
                      </div>
                    )}
                  </div>
                  {book.ingestionRuns[0]?.totalPages && book.ingestionRuns[0].processedPages < book.ingestionRuns[0].totalPages && <button onClick={() => void renderBookPages(book)} disabled={anyBusy} className="mt-3 inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-black text-indigo-700 disabled:opacity-60 dark:text-brand dark:bg-brand/10 dark:border-brand/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">{renderingBookId === book.id && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}{book.ingestionRuns[0].processedPages ? 'Resume page rendering' : 'Render and analyse pages'}, {book.ingestionRuns[0].processedPages}/{book.ingestionRuns[0].totalPages}</button>}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/manifest`} className="app-secondary mt-3">
                      <ListTree className="h-4 w-4" /> {book.confirmedChapters > 0 ? `Chapter manifest, ${book.confirmedChapters} confirmed` : book._count.chapters > 0 ? `Confirm chapter manifest, ${book._count.chapters} draft` : 'Confirm chapter manifest'}
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && book.confirmedChapters > 0 && (
                    <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm dark:bg-brand/10 dark:border-brand/20">
                      <span className="text-indigo-700 dark:text-brand">Extract chapter by chapter from the manifest above so questions are filed and matched against confirmed page ranges.</span>
                    </div>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <button onClick={() => void extractBookQuestions(book)} disabled={anyBusy} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-black text-emerald-800 disabled:opacity-60 sm:ml-3 dark:bg-emerald-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      {extractingBookId === book.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Sparkles className="h-4 w-4" />}
                      {book.confirmedChapters > 0 ? 'Extract whole book (ignores manifest)' : 'Extract questions (no manifest confirmed yet)'}
                    </button>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/figures`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 sm:ml-3 dark:bg-surface dark:border-white/10 dark:text-slate-300 hover:dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <ImageIcon className="h-4 w-4" /> Figures
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/source`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 sm:ml-3 dark:bg-surface dark:border-white/10 dark:text-slate-300 hover:dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <ScanText className="h-4 w-4" /> Source book
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/read`} data-testid={`read-book-${book.id}`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2.5 text-sm font-black text-indigo-700 hover:bg-indigo-100 sm:ml-3 dark:border-brand/30 dark:bg-brand/10 dark:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <BookOpen className="h-4 w-4" /> Compare with questions
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/coverage`} data-testid={`coverage-${book.id}`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 sm:ml-3 dark:bg-surface dark:border-white/10 dark:text-slate-300 hover:dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <ListTree className="h-4 w-4" /> Coverage
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <button
                      type="button"
                      onClick={() => setSmartbook(book, !book.smartbookPublishedAt)}
                      disabled={publishingBookId === book.id}
                      data-testid={`smartbook-toggle-${book.id}`}
                      aria-pressed={Boolean(book.smartbookPublishedAt)}
                      className={`mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-black disabled:opacity-60 sm:ml-3 ${book.smartbookPublishedAt ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:bg-surface dark:border-white/10 dark:text-slate-300'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}
                    >
                      {publishingBookId === book.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <BookOpen className="h-4 w-4" />}
                      {book.smartbookPublishedAt ? 'Published to students (withdraw)' : 'Publish to students'}
                    </button>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/revision`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 sm:ml-3 dark:bg-surface dark:border-white/10 dark:text-slate-300 hover:dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <Layers className="h-4 w-4" /> Revision content
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/provider-agreement`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 sm:ml-3 dark:bg-surface dark:border-white/10 dark:text-slate-300 hover:dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <GitCompareArrows className="h-4 w-4" /> Provider Agreement
                    </Link>
                  )}
                  {book.confirmedChapters > 0 && (
                    <Link href={`/admin/question-bank/books/${book.id}/reconciliation`} className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 sm:ml-3 dark:bg-surface dark:border-white/10 dark:text-slate-300 hover:dark:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                      <ClipboardCheck className="h-4 w-4" /> Reconciliation
                    </Link>
                  )}
                  {book.ingestionRuns[0]?.processedPages > 0 && <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void benchmarkBook(book, 'GEMINI_VISION')} disabled={anyBusy} className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 disabled:opacity-60 dark:text-brand-violet dark:bg-brand-violet/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">{benchmarkingKey === `${book.id}:GEMINI_VISION` && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />}Benchmark Gemini</button><button onClick={() => void benchmarkBook(book, 'MATHPIX_OCR')} disabled={anyBusy} className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 disabled:opacity-60 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">{benchmarkingKey === `${book.id}:MATHPIX_OCR` && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />}Benchmark Mathpix</button><span className="self-center text-xs text-slate-500 dark:text-slate-400">One selected page only; credits are never spent automatically.</span></div>}
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>
      {importingImagesFor && (
        <PageImageImport
          bookTitle={importingImagesFor.title}
          onClose={() => setImportingImagesFor(null)}
          onPdfReady={(pdf) => { const book = importingImagesFor; setImportingImagesFor(null); void uploadBookPdf(book.id, pdf); }}
        />
      )}
    </main>
  );
}
