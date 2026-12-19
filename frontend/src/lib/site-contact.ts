import { whatsappNumber } from '@/lib/whatsapp';

/**
 * How visitors reach Sindhu: the phone, email and address the footer shows. The admin's website editor can replace
 * them (the home page's footer.contact); these are the published defaults.
 */
export const DEFAULT_CONTACT = {
  phone: '+91 8919057248 / +91 9434289963',
  email: 'sindhu.mathswiz@gmail.com',
  address: 'Greenwood Residency, Yapral, Secunderabad, Telangana 500087',
};

export interface SiteContact {
  /** The phone text as written, e.g. "+91 8919057248 / +91 9434289963". */
  phoneText: string;
  /** The first number in it, for a tel: link ("+918919057248"), or null if none is a phone number. */
  callNumber: string | null;
  /** The same number as WhatsApp wants it ("918919057248"), or null if it is not an Indian mobile. */
  whatsapp: string | null;
  email: string;
  address: string;
}

export function siteContact(saved?: { phone?: string; email?: string; address?: string } | null): SiteContact {
  const phoneText = saved?.phone?.trim() || DEFAULT_CONTACT.phone;
  const first = phoneText.split(/[\/,]|\bor\b/i).map((p) => p.trim()).find((p) => p.replace(/\D/g, '').length >= 10) ?? null;
  const whatsapp = whatsappNumber(first);
  const callNumber = whatsapp ? `+${whatsapp}` : first ? first.replace(/[^\d+]/g, '') : null;
  return {
    phoneText,
    callNumber,
    whatsapp,
    email: saved?.email?.trim() || DEFAULT_CONTACT.email,
    address: saved?.address?.trim() || DEFAULT_CONTACT.address,
  };
}
