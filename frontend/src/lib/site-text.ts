import { DEFAULT_CONTACT } from '@/lib/site-contact';

/**
 * The wording of the public pages and the sign-in screens, editable in the admin's website editor (Manage website).
 * The text written here is what the pages show until someone changes it. Edits are saved on the staging site, in a
 * hidden SitePage row per page (slug `text-<page>`, content `{ text: { field: value } }`), and "Publish to live"
 * copies that row to the live database. Only fields that differ from the text here are stored.
 *
 * Field kinds: a line, a paragraph (text; blank lines split paragraphs where a page shows several), a list (one item
 * per line), or pairs (items separated by a blank line: the first line is the heading, the rest its text).
 */

export type FieldKind = 'line' | 'text' | 'list' | 'pairs';
export interface TextField { label: string; kind: FieldKind; value: string; hint?: string }
export interface PageTextDef { title: string; path: string; note?: string; fields: Record<string, TextField> }

const line = (label: string, value: string, hint?: string): TextField => ({ label, kind: 'line', value, hint });
const text = (label: string, value: string, hint?: string): TextField => ({ label, kind: 'text', value, hint });
const list = (label: string, items: string[], hint?: string): TextField => ({ label, kind: 'list', value: items.join('\n'), hint });
const pairs = (label: string, items: Array<[string, string]>, hint?: string): TextField => ({
  label, kind: 'pairs', value: items.map(([head, body]) => `${head}\n${body}`).join('\n\n'), hint,
});

const PRICE_NOTE = 'Prices also appear on the Register page and in the home page questions.';

export const SITE_TEXT = {
  home: {
    title: 'Home', path: '/',
    note: 'The numbers band and this year\'s batches come from the database, not from here.',
    fields: {
      heroTitle: line('Headline', 'Class 11 & 12 Mathematics, taught by Sindhu.'),
      heroSubtitle: text('Sentence under the headline', 'Class 11 and 12 Mathematics is the backbone of every competitive exam. Learn it properly in a small batch, with past papers, practice, tests and progress together in one app.'),
      heroButton: line('Main button', 'Join a batch'),
      heroBadge: line('Label on the Mathematics card', 'Class 11, Class 12, Mathematics'),
      heroStrip: text('Line under the Mathematics card', 'Every competitive exam is built on these two years of Mathematics. Get them right, and the rest follows.'),
      teacherName: line('Teacher\'s name', 'Sindhu Nair'),
      teacherBio: text('About Sindhu', 'I teach mathematics to Class 11 and 12 students. These two years are the backbone of every competitive exam, so we build them carefully: each concept understood, then practised until it holds.\n\nEach batch learns together with me. Practice, tests, recorded classes and doubts are all in this app, so you can pick up exactly where class left off.', 'Leave a blank line between paragraphs.'),
      reasons: pairs('Why learn with Sindhu', [
        ['One teacher, from the first class to the exam', 'Sindhu teaches every class in your batch, and her dashboard shows her which topics each student is stuck on.'],
        ['The Mathematics every exam is built on', 'Competitive exams test Class 11 and 12 Mathematics, only faster and deeper. Practice and tests make each chapter secure.'],
        ['Nothing lost between class and home', 'Practice, tests, recorded classes and doubts are all in the app, so you carry on exactly where class left off.'],
      ]),
      batchesTitle: line('Batches heading', 'Batches for this year'),
      batchesLead: text('Batches sentence', 'Join the batch for your class. Every batch is taught by Sindhu and works in the same app.'),
      batchPoints: list('Points on every batch card', ['Taught by Sindhu', 'Past papers, practice and tests in the app', 'Progress parents can see']),
      appTitle: line('App heading', 'Everything for the course, in one app'),
      appLead: text('App sentence', 'What you study in class carries on at home, on your phone or laptop.', 'A link to the free preview follows it.'),
      appCaption: text('Caption under the app picture', 'The free preview, open to anyone. Students see every chapter once they join.'),
      features: pairs('What the app does', [
        ['Real past papers', 'Board and entrance papers by year and chapter, solved.'],
        ['Practice and mock tests', 'Chapter practice and full mocks, marked instantly.'],
        ['Doubts, any time', 'Ask the doubt helper, or Sindhu.'],
        ['A notebook of your mistakes', 'Every wrong answer, saved for revision.'],
        ['Progress you can see', 'Mastery by topic, test by test.'],
        ['Parents stay in the loop', 'Progress and fees on their own dashboard.'],
      ]),
      faqTitle: line('Questions heading', 'Before you join'),
      faqs: pairs('Questions people ask', [
        ['How do I join a batch?', 'Create an account with your mobile number, then enter the batch code Sindhu gives you. Your place is confirmed once she accepts the request.'],
        ['Which classes do you teach?', 'Class 11 and 12 mathematics: the board exam syllabus, and the backbone of every competitive exam that follows.'],
        ['How much are the fees?', '₹999 a month, or ₹9,999 for the year. The fees page has what each plan includes.'],
        ['How are fees paid?', 'By UPI. Pay from the app, enter your UPI reference, and the fee shows as paid once Sindhu confirms it.'],
        ['Can parents follow progress?', 'Yes. A parent account shows the student’s tests, progress and fees.'],
        ['Can I see the app before joining?', 'Yes. The free preview opens the first chapter of Class 11 or 12, with no account needed.'],
      ], 'The fees and free preview questions keep their links while the question itself is unchanged.'),
      enquiryTitle: line('Enquiry heading', 'Talk to Sindhu before you join'),
      enquiryLead: text('Enquiry sentence', 'Ask about batches, timings, fees or a demo class. Leave your number and she will call or message you back, or reach her now.'),
      enquiryFormTitle: line('Enquiry form heading', 'Leave your number'),
      enquiryFormNote: text('Enquiry form note', 'Only Sindhu sees it. No spam, and you are not signed up for anything.'),
    },
  },
  footer: {
    title: 'Footer and contact', path: '/',
    note: 'Shown at the bottom of every public page. The phone, email and address are also used on the home page.',
    fields: {
      about: text('About line', 'Class 11 and 12 Mathematics, the backbone of every competitive exam, taught by Sindhu in small batches, with practice, tests and progress in one app.'),
      phone: line('Phone', DEFAULT_CONTACT.phone, 'Separate two numbers with " / ". The first is used for calls and WhatsApp.'),
      email: line('Email', DEFAULT_CONTACT.email),
      address: line('Address', DEFAULT_CONTACT.address),
      legal: line('Last line', 'Fees are paid by UPI and confirmed by Sindhu.'),
      closeTitle: line('Join section heading (Courses, Fees and Resources pages)', 'Ready to start Mathematics with Sindhu?'),
      closeLead: text('Join section sentence', 'Create your account, then join your batch with the code Sindhu gives you.'),
      facebook: line('Facebook page link', '', 'Leave empty to hide.'),
      instagram: line('Instagram link', '', 'Leave empty to hide.'),
      youtube: line('YouTube link', '', 'Leave empty to hide.'),
    },
  },
  exams: {
    title: 'Courses', path: '/exams',
    fields: {
      title: line('Heading', 'Class 11 and 12 Mathematics, the backbone of every exam'),
      lead: text('Sentence under the heading', 'Every competitive exam is built on the mathematics of these two years. Learn it properly once, and it carries you through the boards and whatever comes next.'),
      exams: pairs('Courses', [
        ['Class 11', 'Sets and functions, trigonometry, sequences and series, coordinate geometry, limits and probability: the foundations every later chapter leans on.'],
        ['Class 12', 'Matrices, calculus, differential equations, vectors and 3D geometry: the heart of the board exam and of every Mathematics paper after it.'],
        ['Why these two years matter', 'Competitive exams ask the same Class 11 and 12 Mathematics, only faster and deeper. A student secure in these chapters is ready for any of them.'],
      ]),
      howTitle: line('How it works heading', 'How the course works'),
      howLead: text('How it works sentence', 'Every chapter goes round the same four steps, so nothing is learnt once and then forgotten.'),
      howSteps: pairs('How it works steps', [
        ['Learn it in class', 'Sindhu teaches the chapter to your batch, in the order she sets.'],
        ['Practise it', 'Chapter questions in the app. Every wrong answer is saved to your mistake notebook.'],
        ['Test it', 'A timed chapter test or a full mock, marked the moment you finish.'],
        ['Review, then go again', 'The report shows the topics that need the most work, and your next practice starts there.'],
      ]),
      includedTitle: line('Last heading', 'In every batch'),
      includedLead: text('Last sentence', 'Class 11 or Class 12, the course works the same way.'),
      studentsTitle: line('Students card heading', 'For students'),
      included: list('What students get', [
        'Classes with Sindhu, in a topic order she sets',
        'Chapter practice and a notebook of your mistakes',
        'Timed tests and full mock tests, marked at once',
        'A revision plan built from your own attempts',
        'Doubts answered while you study',
      ]),
      parentsTitle: line('Parents card heading', 'For parents'),
      parents: list('What parents see', [
        'Test scores, test by test',
        'The topics going well, and the ones at risk',
        'Attendance and study time each week',
        'Comments from Sindhu',
        'Fees due',
      ], 'Parents see these on their own dashboard, after linking their child\'s account.'),
    },
  },
  pricing: {
    title: 'Fees', path: '/pricing', note: PRICE_NOTE,
    fields: {
      title: line('Heading', 'Fees'),
      lead: text('Sentence under the heading', 'One plan gives a Class 11 or Class 12 student full access to that year\'s Mathematics content, practice and tests.'),
      previewButton: line('Button under the heading', 'Try the free preview first'),
      monthlyName: line('Monthly plan name', 'Monthly'),
      monthlyPrice: line('Monthly price', '₹999'),
      monthlyPer: line('Monthly price note', 'a month'),
      monthlyText: text('Monthly description', 'Full Mathematics access for Class 11 or Class 12, paid month by month.'),
      monthlyButton: line('Monthly button', 'Choose monthly'),
      yearlyBadge: line('Yearly sticker', '2 months free'),
      yearlyName: line('Yearly plan name', 'Yearly'),
      yearlyPrice: line('Yearly price', '₹9,999'),
      yearlyPer: line('Yearly price note', 'a year'),
      yearlyText: text('Yearly description', 'A full year of Mathematics for Class 11 or Class 12, for less than ten monthly payments.'),
      yearlyButton: line('Yearly button', 'Choose yearly'),
      includedTitle: line('Second heading', 'Every plan includes'),
      includedLead: text('Second sentence', 'Fees are paid by UPI. Paid access starts once Sindhu confirms the payment.'),
      included: list('What every plan includes', [
        'Complete Class 11 or Class 12 Mathematics learning paths',
        'Chapter practice, mistake notebook and revision lists',
        'All timed tests and detailed test reports',
        'Teacher-guided feedback and progress insight',
      ]),
    },
  },
  resources: {
    title: 'Resources', path: '/resources',
    fields: {
      title: line('Heading', 'Study guides'),
      lead: text('Sentence under the heading', 'Getting the most from mock tests and past papers, for any exam.'),
      mockTitle: line('Mock tests heading', 'Make the timer familiar before it matters'),
      mockLead: text('Mock tests sentence', 'Practise pacing and calm decisions, then plan revision from the report.'),
      mockSteps: pairs('Mock test steps', [
        ['Choose', 'A chapter check, or a full paper.'],
        ['Attempt', 'One sitting, a clear timer, no distractions.'],
        ['Analyse', 'Plan what to revisit from the report.'],
      ]),
      mockNoteTitle: line('Mock tests note heading', 'After every test'),
      mockNote: list('Mock tests note', ['Review every incorrect and flagged question.', 'See the time you spent on each topic.', 'Add your weak topics to your next practice plan.']),
      papersTitle: line('Past papers heading', 'Use past papers to practise decisions'),
      papersLead: text('Past papers sentence', 'A past paper helps most when treated like a real attempt: timed, reviewed, then turned into a revision plan.'),
      papersSteps: pairs('Past paper steps', [
        ['Mark what slowed you', 'Flag the questions that took too long, even the ones you got right.'],
        ['Name the mistake', 'Separate a concept gap from a careless error. They need different fixes.'],
        ['Retry after revision', 'Come back to the right questions once the concept is fresh again.'],
      ]),
      papersNoteTitle: line('Past papers note heading', 'What to bring to each paper'),
      papersNote: list('Past papers note', ['A timer: practise one uninterrupted sitting when you can.', 'A review note: write why an answer went wrong, not just the answer.']),
    },
  },
  privacy: {
    title: 'Privacy', path: '/privacy',
    fields: {
      title: line('Heading', 'Privacy'),
      lead: text('Sentence under the heading', 'This summary explains the information Mathswiz uses to operate the learning platform and how students, parents and teachers can ask for support.'),
      sections: pairs('Sections', [
        ['We do not sell personal learning data', 'Information is used to provide accounts, learning progress, teacher support and relevant communication.'],
        ['Information we use', 'Account contact details, enrolment context, learning activity, test attempts and progress records needed to provide the service.'],
        ['Why we use it', 'To operate the platform, personalise practice, show progress, help teachers support learners, and respond to account requests.'],
        ['Counting visits', 'When you open a page of this website, we count the visit: the page, the website you came from, your country and the kind of device. We do not keep your internet address or set a cookie for this, so a visit cannot be traced to you. Browsers set to ask websites not to track them are not counted.'],
        ['Who can see it', 'Students see their own learning. Authorised teachers and school administrators see information needed to support their classes. Parents receive the updates made available for their child.'],
        ['Your choices', `For account, correction, access or deletion questions, contact Sindhu’s Mathswiz Classes at ${DEFAULT_CONTACT.email}.`],
      ]),
    },
  },
  login: {
    title: 'Sign in', path: '/login',
    fields: {
      title: line('Heading', 'Sign In'),
      lead: text('Sentence under the heading', 'Welcome back to Sindhu\'s Mathswiz Classes'),
    },
  },
  register: {
    title: 'Register', path: '/register', note: PRICE_NOTE,
    fields: {
      chooseTitle: line('Heading, first step', 'Choose your account type'),
      profileTitle: line('Heading, second step', 'Complete your profile'),
      studentTitle: line('Student choice', 'I am a Student'),
      studentDetail: line('Student choice detail', 'Access study materials and join batches.'),
      parentTitle: line('Parent choice', 'I am a Parent'),
      parentDetail: line('Parent choice detail', 'Track your child\'s performance and fees.'),
      teacherTitle: line('Teacher choice', 'I am a Teacher'),
      teacherDetail: line('Teacher choice detail', 'Manage batches and upload resources.'),
      microsoftNote: line('Microsoft sign-up note', 'Creates a student account and fills in your profile'),
      accessTitle: line('Plan heading', 'Choose your access'),
      accessNote: text('Plan note', 'Free preview access is available to everyone. Full plans are for Class 11 or Class 12 Mathematics.'),
      freeTitle: line('Free plan name', 'Free preview'),
      freeDetail: line('Free plan detail', 'Explore sample lessons and features'),
      monthlyTitle: line('Monthly plan name', 'Monthly'),
      monthlyPrice: line('Monthly price', '₹999'),
      monthlyDetail: line('Monthly plan detail', 'Full access for one month'),
      yearlyTitle: line('Yearly plan name', 'Yearly'),
      yearlyPrice: line('Yearly price', '₹9,999'),
      yearlyDetail: line('Yearly plan detail', 'Full access for one year'),
      paymentNote: text('Payment note', 'You will receive the payment instructions after registration. Full access activates after payment confirmation.'),
      successTitle: line('Heading after registering', 'Registration Successful!'),
    },
  },
  'free-preview': {
    title: 'Free preview', path: '/free-preview',
    fields: {
      title: line('Heading', 'See the learning flow before you enrol.'),
      lead: text('Sentence under the heading', 'Real verified first-chapter content, with premium areas clearly protected.'),
      lockTitle: line('Locked dashboard heading', 'Full dashboard after enrolment.'),
      lockText: text('Locked dashboard note', 'All chapters, saved mistakes and progress trends come with a plan.'),
      taskTitle: line('Dashboard heading', 'Explore the free first chapter.'),
      taskText: text('Dashboard note', 'This is a restricted version of the student learning experience. Flashcards include every verified question; only questions with a complete answer key appear in scored practice.'),
      preparing: line('Shown when no chapter is ready', 'Free preview is being prepared.'),
    },
  },
} satisfies Record<string, PageTextDef>;

export type PageKey = keyof typeof SITE_TEXT;
export type PageText<P extends PageKey> = Record<keyof (typeof SITE_TEXT)[P]['fields'], string>;

export const PAGE_KEYS = Object.keys(SITE_TEXT) as PageKey[];
export const isPageKey = (key: string): key is PageKey => Object.hasOwn(SITE_TEXT, key);

/** The hidden SitePage row that holds a page's edited text. */
export const textSlug = (page: PageKey) => `text-${page}`;

const fieldsOf = (page: PageKey): Record<string, TextField> => SITE_TEXT[page].fields;

/** The stored edits, kept only for known fields of this page, trimmed, and only where they differ from the default. */
export function cleanEdits(page: PageKey, edits: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!edits || typeof edits !== 'object') return out;
  for (const [key, field] of Object.entries(fieldsOf(page))) {
    const raw = (edits as Record<string, unknown>)[key];
    if (typeof raw !== 'string') continue;
    const value = raw.replace(/\r\n/g, '\n').trim().slice(0, 10_000);
    if (value && value !== field.value) out[key] = value;
  }
  return out;
}

/** The text a page shows: each field's stored edit, or its default. Empty defaults (social links) stay empty. */
export function mergeText<P extends PageKey>(page: P, stored: unknown): PageText<P> {
  const edits = cleanEdits(page, (stored as { text?: unknown } | null)?.text);
  return Object.fromEntries(Object.entries(fieldsOf(page)).map(([key, field]) => [key, edits[key] ?? field.value])) as PageText<P>;
}

/** A list field's items, one per line. */
export const lines = (value: string) => value.split('\n').map((s) => s.trim()).filter(Boolean);

/** Paragraphs separated by a blank line. */
export const paragraphs = (value: string) => value.split(/\n\s*\n/).map((s) => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);

/** A pairs field's items: the first line is the heading, the lines after it the text. */
export const pairItems = (value: string) =>
  value.split(/\n\s*\n/).map((block) => {
    const [head = '', ...rest] = block.trim().split('\n');
    return { title: head.trim(), text: rest.map((s) => s.trim()).filter(Boolean).join(' ') };
  }).filter((item) => item.title);

/** Two stored edit maps hold the same text (key order aside). */
export function sameEdits(a: Record<string, string>, b: Record<string, string>): boolean {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
}
