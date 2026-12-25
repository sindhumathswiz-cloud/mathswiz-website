import { createHash } from 'node:crypto';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { clientIp } from '@/lib/canonical-host';
import { deviceFrom, indiaDay, isBot, isTrackedPath, referrerHost } from '@/lib/visits';

export const dynamic = 'force-dynamic';

const done = () => new Response(null, { status: 204 });

/**
 * POST /api/visits { path, referrer }: counts one view of a public page (components/VisitTracker). Open to everyone,
 * rate-limited per address by proxy.ts. Always answers 204, so a page never waits on or learns from it. Bots and the
 * admin's and teachers' own visits are not counted. Nothing that identifies the visitor is kept (see PageVisit).
 */
export async function POST(req: Request) {
  const ua = req.headers.get('user-agent') ?? '';
  if (isBot(ua)) return done();

  let body: { path?: unknown; entry?: unknown; referrer?: unknown };
  try { body = await req.json(); } catch { return done(); }
  const path = typeof body.path === 'string' ? body.path.split(/[?#]/)[0].slice(0, 200) : '';
  if (!isTrackedPath(path)) return done();

  try {
    const role = (await getServerSession(authOptions))?.user?.role;
    if (role === 'ADMIN' || role === 'TEACHER') return done();

    const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').split(',')[0].trim();
    const country = req.headers.get('cf-ipcountry')?.toUpperCase() ?? '';
    const visitorHash = createHash('sha256')
      .update(`${process.env.NEXTAUTH_SECRET ?? ''}|${indiaDay()}|${clientIp(req.headers)}|${ua}`)
      .digest('hex')
      .slice(0, 32);
    await prisma.pageVisit.create({
      data: {
        path,
        entry: body.entry === true,
        referrer: body.entry === true && typeof body.referrer === 'string' ? referrerHost(body.referrer, host) : null,
        country: /^[A-Z]{2}$/.test(country) && country !== 'XX' ? country : null, // XX/T1: unknown or Tor
        device: deviceFrom(ua),
        visitorHash,
      },
    });
  } catch (error) {
    console.error('Visit not counted:', error);
  }
  return done();
}
