import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/auth-server';

export const dynamic = 'force-dynamic';

/** A doubt's photo: shown to the student who sent it, the teacher the doubt went to, and admins. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedUser();
  if ('error' in auth) return auth.error;
  const { id } = await params;
  const image = await prisma.doubtImage.findUnique({ where: { id } });
  if (!image) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const allowed = auth.user.role === 'ADMIN'
    || image.userId === auth.user.id
    || Boolean(await prisma.teacherQuery.findFirst({ where: { imageUrl: `/api/doubt-images/${id}`, teacherId: auth.user.id }, select: { id: true } }));
  if (!allowed) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  return new NextResponse(new Uint8Array(image.bytes), {
    headers: { 'Content-Type': image.mimeType, 'Cache-Control': 'private, max-age=86400' },
  });
}
