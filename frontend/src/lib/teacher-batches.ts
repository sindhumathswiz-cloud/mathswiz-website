import prisma from '@/lib/prisma';

/** The batches a teacher runs. An admin: every batch except the automated tests' own. */
export async function teacherBatchIds(user: { id: string; role: string }): Promise<string[]> {
  const batches = await prisma.batch.findMany({
    where: user.role === 'ADMIN' ? { NOT: { name: { startsWith: 'E2E' } } } : { teacherId: user.id },
    select: { id: true },
  });
  return batches.map((b) => b.id);
}

export interface RosterStudent {
  id: string;
  name: string;
  phone: string | null;
  parents: Array<{ name: string; phone: string | null }>;
}

/** The approved students of a batch, with their own and their parents' phone numbers (for WhatsApp). */
export async function batchRoster(batchId: string): Promise<RosterStudent[]> {
  const enrollments = await prisma.batchEnrollment.findMany({
    where: { batchId, status: 'APPROVED' },
    select: {
      student: {
        select: {
          id: true, firstName: true, lastName: true, mobileNumber: true, phone: true,
          studentLinks: { select: { parent: { select: { firstName: true, lastName: true, mobileNumber: true, phone: true } } } },
        },
      },
    },
  });
  return enrollments
    .map(({ student: s }) => ({
      id: s.id,
      name: [s.firstName, s.lastName].filter(Boolean).join(' ') || 'Student',
      phone: s.mobileNumber || s.phone || null,
      parents: s.studentLinks.map(({ parent: p }) => ({ name: [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Parent', phone: p.mobileNumber || p.phone || null })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The institute's name as the website shows it, for signing messages. */
export async function instituteName(): Promise<string> {
  const page = await prisma.sitePage.findUnique({ where: { slug: 'home' }, select: { globalSettings: true } }).catch(() => null);
  const name = (page?.globalSettings as { instituteName?: string } | null)?.instituteName;
  return name?.trim() || "Sindhu's Mathswiz Classes";
}
