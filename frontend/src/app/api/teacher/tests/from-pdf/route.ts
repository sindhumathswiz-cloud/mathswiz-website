import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { requirePremiumTeacher } from '@/lib/teacher-api-guard';
import { mathpixConfigured, pdfToMarkdown } from '@/lib/mathpix-pdf';
import { readTestPaper } from '@/lib/paper-to-test';

export const runtime = 'nodejs';
// Mathpix takes up to about three minutes a PDF, and a paper the patterns cannot read goes to the AI after that.
export const maxDuration = 600;

const MAX_PDF_BYTES = 20 * 1024 * 1024;

/** The uploaded file if it is a real PDF (it starts with "%PDF") of a sensible size, else an error to show. */
async function readPdf(value: FormDataEntryValue | null, label: string): Promise<File | string | null> {
  if (value === null || (value instanceof File && value.size === 0)) return null;
  if (!(value instanceof File)) return `The ${label} must be a file.`;
  if (value.size > MAX_PDF_BYTES) return `The ${label} is larger than 20 MB.`;
  const head = new TextDecoder().decode(await value.slice(0, 4).arrayBuffer());
  return head === '%PDF' ? value : `The ${label} is not a PDF.`;
}

/**
 * Reads an uploaded test paper (and, if given, its solutions) into questions for the teacher to check. Nothing is
 * saved here: the reviewed questions are saved by ./save.
 */
export async function POST(req: Request) {
  const guard = await requirePremiumTeacher(await getServerSession(authOptions));
  if (!guard.ok) return guard.response;
  if (!mathpixConfigured()) return NextResponse.json({ error: 'Reading PDFs is not set up on this server.' }, { status: 503 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Upload the paper as a PDF file.' }, { status: 400 });
  }
  const paper = await readPdf(form.get('paper'), 'question paper');
  if (paper === null) return NextResponse.json({ error: 'Choose the question paper PDF.' }, { status: 400 });
  if (typeof paper === 'string') return NextResponse.json({ error: paper }, { status: 400 });
  const solutions = await readPdf(form.get('solutions'), 'solutions file');
  if (typeof solutions === 'string') return NextResponse.json({ error: solutions }, { status: 400 });

  try {
    const [paperText, solutionsText] = await Promise.all([pdfToMarkdown(paper), solutions ? pdfToMarkdown(solutions) : null]);
    const read = await readTestPaper(paperText, solutionsText);
    if (read.questions.length === 0) return NextResponse.json({ error: 'No questions were found in this PDF.' }, { status: 422 });
    return NextResponse.json(read);
  } catch (error) {
    console.error('[POST /api/teacher/tests/from-pdf]', error);
    const message = error instanceof Error ? error.message : 'unknown error';
    return NextResponse.json({ error: `The PDF could not be read (${message}). Try again in a few minutes.` }, { status: 502 });
  }
}
