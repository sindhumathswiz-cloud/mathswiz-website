import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { requestAuditContext } from '@/lib/audit-log';
import { runPdfInventory } from '@/lib/book-pipeline';

export const runtime = 'nodejs';
export const maxDuration = 180;

export async function POST(request: Request, { params }: { params: Promise<{ id: string; runId: string }> }) {
  const auth = await getAuthenticatedUser(['ADMIN']);
  if ('error' in auth) return auth.error;
  const { id, runId } = await params;
  const result = await runPdfInventory({ bookId: id, runId, actorId: auth.user.id, auditContext: requestAuditContext(request) });
  return NextResponse.json(result.json, { status: result.status });
}
