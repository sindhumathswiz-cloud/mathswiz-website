import { cleanMathpixMarkdown } from './mathpix-parser';

const MATHPIX_PDF_URL = 'https://api.mathpix.com/v3/pdf';
const POLL_EVERY_MS = 3000;
const MAX_POLLS = 60; // about three minutes

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function mathpixConfigured(): boolean {
  return Boolean(process.env.MATHPIX_APP_ID && process.env.MATHPIX_APP_KEY);
}

/**
 * A whole PDF as Markdown with the maths in $...$ / $$...$$, read by Mathpix's PDF service: send the file, wait for it
 * to finish, fetch the Markdown. Throws when Mathpix is not set up, reports an error, or takes longer than ~3 minutes.
 */
export async function pdfToMarkdown(file: Blob): Promise<string> {
  if (!mathpixConfigured()) throw new Error('Mathpix credentials missing.');
  const headers = { app_id: process.env.MATHPIX_APP_ID!, app_key: process.env.MATHPIX_APP_KEY! };

  const form = new FormData();
  form.append('file', file);
  form.append('options_json', JSON.stringify({ math_inline_delimiters: ['$', '$'], math_display_delimiters: ['$$', '$$'], rm_spaces: true }));
  const started = await (await fetchWithTimeout(MATHPIX_PDF_URL, { method: 'POST', headers, body: form }, 30_000)).json();
  if (started.error) throw new Error(started.error);
  if (!started.pdf_id) throw new Error('No pdf_id returned from Mathpix');

  for (let poll = 0; ; poll++) {
    if (poll >= MAX_POLLS) throw new Error('Mathpix processing timed out');
    await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
    const status = await (await fetchWithTimeout(`${MATHPIX_PDF_URL}/${started.pdf_id}`, { headers }, 15_000)).json();
    if (status.status === 'completed') break;
    if (status.status === 'error') throw new Error('Mathpix PDF processing failed');
  }

  const markdown = await (await fetchWithTimeout(`${MATHPIX_PDF_URL}/${started.pdf_id}.md`, { headers }, 30_000)).text();
  return cleanMathpixMarkdown(markdown);
}
