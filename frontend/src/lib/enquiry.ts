import { z } from 'zod';

/**
 * The home page's "Ask about joining" form. A visitor who has not signed up leaves their name and number; it is saved
 * as a lead in the Lead CRM (source "Website enquiry") for Sindhu to call or message back.
 */

export const ENQUIRY_SOURCE = 'Website enquiry';

export const ENQUIRY_CLASSES = ['Class 11', 'Class 12', 'Other'] as const;
export const ENQUIRY_EXAMS = ['CBSE boards', 'JEE Main & Advanced', 'NDA', 'CUET', 'Not sure yet'] as const;
export const ENQUIRY_WANTS = ['Joining a batch', 'A demo class', 'Fees and timings', 'Something else'] as const;
export const ENQUIRY_ROLES = ['Student', 'Parent'] as const;

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);

export const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80, 'Keep the name under 80 characters'),
  phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number')),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email, or leave it empty').max(120)]).optional()
    .transform((v) => v || undefined),
  role: z.enum(ENQUIRY_ROLES).default('Student'),
  studentClass: z.enum(ENQUIRY_CLASSES).optional(),
  exam: z.enum(ENQUIRY_EXAMS).optional(),
  wants: z.enum(ENQUIRY_WANTS).default('Joining a batch'),
  message: optionalText(1000),
  /** A field people never see. Bots fill every field; a filled one is accepted silently and not saved. */
  website: z.string().optional(),
});

export type Enquiry = z.infer<typeof enquirySchema>;

/** The lead the CRM shows for an enquiry. */
export function enquiryToLead(e: Enquiry) {
  const interest = [e.studentClass && e.studentClass !== 'Other' ? e.studentClass : null, e.exam && e.exam !== 'Not sure yet' ? e.exam : null]
    .filter(Boolean).join(' · ');
  return {
    name: e.name,
    phone: e.phone,
    email: e.email ?? null,
    source: ENQUIRY_SOURCE,
    courseInterest: interest || null,
    notes: enquiryNote(e),
    status: 'NEW',
  };
}

export function enquiryNote(e: Enquiry): string {
  const lines = [
    `Asked about: ${e.wants}.`,
    e.role === 'Parent' ? 'Sent by a parent.' : null,
    e.studentClass === 'Other' ? 'Class: other than 11 or 12.' : null,
    e.exam === 'Not sure yet' ? 'Exam: not sure yet.' : null,
    e.message ? `Message: ${e.message}` : null,
  ];
  return lines.filter(Boolean).join('\n');
}

/** First field error for each field, for the form to show beside it. */
export function enquiryErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
