import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { ENQUIRY_SOURCE, enquiryErrors, enquiryNote, enquirySchema, enquiryToLead } from '@/lib/enquiry';
import { E2E_EXCLUSIONS } from '@/lib/content-sync/exclusions';

export const dynamic = 'force-dynamic';

/** A second enquiry from the same number within this time is added to the first lead, not saved as another. */
const REPEAT_WINDOW_MS = 24 * 60 * 60_000;

const THANKS = "Thank you. Sindhu will call or message you on WhatsApp soon.";

/**
 * POST /api/enquiries: the home page's "Ask about joining" form, open to visitors who are not signed in. Saves a
 * lead in the Lead CRM and tells the admins. Rate-limited per address like registration (proxy.ts).
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Send the form as JSON.' }, { status: 400 });
  }

  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please check the highlighted fields.', fields: enquiryErrors(parsed.error) }, { status: 400 });
  }
  const enquiry = parsed.data;
  // Filled in by a bot: answer as if saved, so it has nothing to learn from, and save nothing.
  if (enquiry.website?.trim()) return NextResponse.json({ ok: true, message: THANKS }, { status: 201 });

  try {
    const recent = await prisma.lead.findFirst({
      where: { phone: enquiry.phone, source: ENQUIRY_SOURCE, createdAt: { gte: new Date(Date.now() - REPEAT_WINDOW_MS) } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, notes: true },
    });
    if (recent) {
      const when = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
      await prisma.lead.update({
        where: { id: recent.id },
        data: { notes: `${recent.notes ? `${recent.notes}\n\n` : ''}Sent again on ${when}:\n${enquiryNote(enquiry)}` },
      });
      return NextResponse.json({ ok: true, message: THANKS }, { status: 200 });
    }

    const lead = await prisma.lead.create({ data: enquiryToLead(enquiry) });

    // The admins see it in the bell as well as in the Lead CRM. Test accounts are left out.
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN', mobileNumber: { notIn: E2E_EXCLUSIONS.userMobiles } },
      select: { id: true },
    });
    if (admins.length) {
      const asked = [enquiry.wants.toLowerCase(), lead.courseInterest].filter(Boolean).join(', ');
      await prisma.notification.createMany({
        data: admins.map((a) => ({
          userId: a.id,
          title: 'New enquiry from the website',
          message: `${enquiry.name} (${enquiry.phone}${enquiry.role === 'Parent' ? ', a parent' : ''}) asked about ${asked}. Open the Lead CRM to call back.`,
          type: 'SYSTEM',
        })),
      }).catch((e) => console.error('Enquiry saved, but the admin notification failed:', e));
    }

    return NextResponse.json({ ok: true, message: THANKS }, { status: 201 });
  } catch (error) {
    console.error('Could not save an enquiry:', error);
    return NextResponse.json({ error: 'Your message could not be sent just now. Please call or WhatsApp instead.' }, { status: 500 });
  }
}
