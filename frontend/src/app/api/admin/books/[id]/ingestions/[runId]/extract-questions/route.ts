import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { requestAuditContext } from '@/lib/audit-log';
import { runExtractQuestionsBatch } from '@/lib/extract-questions-batch';

export const runtime = 'nodejs';
export const maxDuration = 240;

/**
 * Extracts questions from the next batch of a book's rendered pages. The work is in lib/extract-questions-batch.ts,
 * shared with scripts/extract-book-questions.ts, which runs a whole book from the command line.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; runId: string }> }) {
  const auth = await getAuthenticatedUser(['ADMIN']);
  if ('error' in auth) return auth.error;
  const { id, runId } = await params;
  const body = await request.json().catch(() => ({}));
  const result = await runExtractQuestionsBatch({
    bookId: id,
    runId,
    body: body && typeof body === 'object' && !Array.isArray(body) ? body : {},
    actorId: auth.user.id,
    auditContext: requestAuditContext(request),
  });
  return NextResponse.json(result.json, { status: result.status });
}
