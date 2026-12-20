/**
 * Students' and parents' own words, copied exactly from the institute's Classplus app. The home page shows these
 * unless testimonials have been added in the website editor, which then take their place. Never write one here that
 * a real student or parent did not give.
 */
export interface Testimonial { name: string; role?: string; quote: string; photoUrl?: string }

export const CLASSPLUS_TESTIMONIALS: Testimonial[] = [];
