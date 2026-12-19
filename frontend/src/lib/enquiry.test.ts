import { describe, expect, it } from 'vitest';
import { enquirySchema, enquiryToLead } from './enquiry';
import { siteContact } from './site-contact';

describe('enquiry form', () => {
  it('accepts a mobile number written with +91, spaces or a leading 0, and keeps the 10 digits', () => {
    for (const phone of ['+91 98765 43210', '098765-43210', '9876543210']) {
      const r = enquirySchema.safeParse({ name: 'Asha', phone });
      expect(r.success && r.data.phone).toBe('9876543210');
    }
  });

  it('refuses a number that is not an Indian mobile, a one-letter name and a bad email', () => {
    const r = enquirySchema.safeParse({ name: 'A', phone: '12345', email: 'not-an-email' });
    expect(r.success).toBe(false);
    const fields = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(['name', 'phone', 'email']));
  });

  it('treats an empty email and message as not given', () => {
    const r = enquirySchema.parse({ name: 'Asha', phone: '9876543210', email: '', message: '   ' });
    expect(r.email).toBeUndefined();
    expect(r.message).toBeUndefined();
  });

  it('turns an enquiry into a CRM lead: class and exam as the interest, the rest in the notes', () => {
    const lead = enquiryToLead(enquirySchema.parse({
      name: 'Ravi Kumar', phone: '9876543210', role: 'Parent', studentClass: 'Class 12', exam: 'JEE Main & Advanced',
      wants: 'A demo class', message: 'Weekend batches?',
    }));
    expect(lead).toEqual({
      name: 'Ravi Kumar', phone: '9876543210', email: null, source: 'Website enquiry', status: 'NEW',
      courseInterest: 'Class 12 · JEE Main & Advanced',
      notes: 'Asked about: A demo class.\nSent by a parent.\nMessage: Weekend batches?',
    });
  });

  it('leaves the interest empty when the class is "other" and the exam not decided, and says so in the notes', () => {
    const lead = enquiryToLead(enquirySchema.parse({ name: 'Asha', phone: '9876543210', studentClass: 'Other', exam: 'Not sure yet' }));
    expect(lead.courseInterest).toBeNull();
    expect(lead.notes).toBe('Asked about: Joining a batch.\nClass: other than 11 or 12.\nExam: not sure yet.');
  });
});

describe('site contact', () => {
  it('calls and WhatsApps the first of several numbers', () => {
    expect(siteContact()).toMatchObject({ phoneText: '+91 8919057248 / +91 9434289963', callNumber: '+918919057248', whatsapp: '918919057248' });
  });

  it('uses the details saved in the website editor, and drops links for a number that is not one', () => {
    expect(siteContact({ phone: '040 2711 2233', email: 'office@example.com' })).toMatchObject({ callNumber: '04027112233', whatsapp: null, email: 'office@example.com' });
    expect(siteContact({ phone: 'ask at the office' })).toMatchObject({ callNumber: null, whatsapp: null });
  });
});
