import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { E2E_EXCLUSIONS } from '@/lib/content-sync/exclusions';

/** The signed-in admin, or null. The proxy already limits /api/admin to admins; this is the route's own check. */
export async function signedInAdmin(): Promise<{ id: string; role: string } | null> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  return user?.id && user.role === 'ADMIN' ? { id: user.id, role: user.role } : null;
}

/** The end-to-end suite's accounts: like the content sync, their changes never reach live. */
export async function isTestAccount(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { mobileNumber: true } });
  return userId.startsWith(E2E_EXCLUSIONS.idPrefix) || E2E_EXCLUSIONS.userMobiles.includes(user?.mobileNumber ?? '');
}
