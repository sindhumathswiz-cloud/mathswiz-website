'use client';

import Link from 'next/link';
import { Roboto_Slab } from 'next/font/google';
import {
  ArrowRight, BookOpen, BrainCircuit, CalendarDays, ChevronDown, ClipboardCheck, GraduationCap, HeartHandshake,
  LineChart, MessageCircleQuestion, NotebookPen, Users,
} from 'lucide-react';
import EnquirySection from '@/components/home/EnquirySection';
import { siteContact } from '@/lib/site-contact';

/**
 * The public homepage, laid out after the single-instructor homepage of Eduma, the best-selling education template
 * (themeforest.net/item/eduma-education-wordpress-theme/14058034): a dark hero with one clear call to action, a
 * "Hello, I'm ..." introduction, the open batches as course cards, a band of counts, a grid of what the app does,
 * "why learn with me", students' words, a form to ask about joining (with call, WhatsApp and email), questions people
 * ask, and a last call to action.
 *
 * Everything shown is real: counts and batches come from the database (see app/page.tsx), and the admin's website
 * editor can override the text. Testimonials appear only once real ones are added there; none are made up here.
 */

const slab = Roboto_Slab({ subsets: ['latin'], weight: ['500', '700', '800'], display: 'swap' });

interface OpenBatch { name: string; classLabel: string | null; year: string | null }
export interface HomeFacts { approvedQuestions: number; publishedBooks: number; openBatches: OpenBatch[] }
interface HomePageClientProps { content?: any; globalSettings?: any; isPreview?: boolean; facts?: HomeFacts }

const EXAMS = ['CBSE boards', 'JEE Main & Advanced', 'NDA', 'CUET'];

const defaultFeatures = [
  { Icon: BookOpen, title: 'Real past papers', description: 'Board and entrance questions by year and chapter, with their solutions. Build your own timed test from them.' },
  { Icon: ClipboardCheck, title: 'Practice and mock tests', description: 'Chapter practice, a timed practice arena and full mock tests, marked the moment you finish.' },
  { Icon: MessageCircleQuestion, title: 'Doubts, any time', description: 'Ask the doubt helper while you study, or send the question to Sindhu.' },
  { Icon: NotebookPen, title: 'A notebook of your mistakes', description: 'Every wrong answer is saved, so revision starts with what you actually got wrong.' },
  { Icon: LineChart, title: 'Progress you can see', description: 'Mastery for every topic, test by test, so you know where your marks are coming from.' },
  { Icon: HeartHandshake, title: 'Parents stay in the loop', description: 'Parents see progress and fees on their own dashboard. Fees are paid by UPI.' },
];

const reasons = [
  { title: 'One teacher, from the first class to the exam', description: 'Sindhu teaches every class in your batch, and her dashboard shows her which topics each student is stuck on.' },
  { title: 'Practice for the exam you are sitting', description: 'Boards, JEE, NDA and CUET ask in different ways. Practice and tests follow the paper you are preparing for.' },
  { title: 'Nothing lost between class and home', description: 'Practice, tests, recorded classes and doubts are all in the app, so you carry on exactly where class left off.' },
];

const faqs = [
  { q: 'How do I join a batch?', a: 'Create an account with your mobile number, then enter the batch code Sindhu gives you. Your place is confirmed once she accepts the request.' },
  { q: 'Which exams do you prepare for?', a: 'Class 11 and 12 mathematics for the CBSE boards, JEE Main and Advanced, NDA and CUET.' },
  { q: 'How are fees paid?', a: 'By UPI. Pay from the app, enter your UPI reference, and the fee shows as paid once Sindhu confirms it.' },
  { q: 'Can parents follow progress?', a: 'Yes. A parent account shows the student’s tests, progress and fees.' },
];

function Kicker({ children, onDark = false }: { children: React.ReactNode; onDark?: boolean }) {
  return <p className={`text-xs font-bold uppercase tracking-[.2em] ${onDark ? 'text-amber-300' : 'text-amber-600 dark:text-amber-300'}`}>{children}</p>;
}

function SectionTitle({ kicker, title, intro, center = false }: { kicker: string; title: string; intro?: string; center?: boolean }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <Kicker>{kicker}</Kicker>
      <h2 className={`${slab.className} mt-3 text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white sm:text-4xl`}>{title}</h2>
      {intro && <p className="mt-4 text-lg leading-8 text-slate-600 dark:text-slate-300">{intro}</p>}
    </div>
  );
}

export default function HomePageClient({ content = {}, globalSettings = {}, facts }: HomePageClientProps) {
  const hero = content.hero ?? {};
  const teacher = content.teacher ?? {};
  const institute = globalSettings.instituteName || "Sindhu's Mathswiz Classes";
  // The admin's chosen brand colour, when set, replaces the template's highlighter yellow on the main buttons.
  const brand: string | undefined = globalSettings.mainColor;
  const ctaStyle = brand ? { backgroundColor: brand, color: '#fff' } : undefined;

  const title = hero.title || 'Class 11 & 12 maths, taught by Sindhu.';
  const subtitle = hero.subtitle || 'Small batches for the CBSE boards, JEE, NDA and CUET, with past papers, practice, tests and progress together in one app.';
  const badge = hero.badgeText || hero.badge || 'Class 11 · Class 12 · Maths';
  const ctaText = hero.ctaText || hero.primaryButton?.text || 'Join a batch';
  const requestedCtaLink = hero.ctaLink || hero.primaryButton?.link || '/register';
  // Older homepage records used /signup; registration lives at /register.
  const ctaLink = requestedCtaLink === '/signup' ? '/register' : requestedCtaLink;
  const heroImage: string | undefined = hero.heroImage && !/unsplash\.com/.test(hero.heroImage) ? hero.heroImage : undefined;

  const customFeatures = Array.isArray(content.features?.items) && content.features.items.length ? content.features.items : null;
  const testimonials = (Array.isArray(content.testimonials?.items) ? content.testimonials.items : [])
    .filter((t: any) => (t.comment || t.quote)?.trim() && t.name?.trim() && t.name !== 'New Student');

  const stats = Array.isArray(content.stats?.items) && content.stats.items.length
    ? content.stats.items.slice(0, 4)
    : [
        ...(facts?.approvedQuestions ? [{ value: facts.approvedQuestions.toLocaleString('en-IN'), label: 'Practice questions' }] : []),
        ...(facts?.publishedBooks ? [{ value: String(facts.publishedBooks), label: 'Textbooks in the app' }] : []),
        { value: '11 & 12', label: 'Classes taught' },
        { value: String(EXAMS.length), label: 'Exams prepared for' },
      ];

  const bio: string[] = typeof teacher.bio === 'string' && teacher.bio.trim()
    ? teacher.bio.split(/\n\s*\n/)
    : [
        'I teach mathematics to Class 11 and 12 students preparing for their CBSE boards, JEE Main and Advanced, NDA and CUET.',
        'Each batch learns together with me. Practice, tests, recorded classes and doubts are all in this app, so you can pick up exactly where class left off.',
      ];
  const teacherName: string = teacher.name || 'Sindhu Nair';
  // The same contact details the site footer shows (it reads them from content.content.footer).
  const contact = siteContact(content.content?.footer?.contact ?? content.footer?.contact);
  const initials = teacherName.split(/\s+/).map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="overflow-hidden bg-white text-slate-900 dark:bg-[#0d0f1c] dark:text-white">
      {/* Hero: Eduma's dark, centred opener with a single highlighted call to action. */}
      <section className="relative isolate flex min-h-[560px] items-center justify-center overflow-hidden bg-[#141833] px-4 pb-20 pt-32 text-center text-white sm:px-8 lg:min-h-[640px]">
        {heroImage ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroImage} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-[#141833]/75" />
          </>
        ) : (
          <>
            {/* Graph paper, the page every maths student knows. */}
            <div className="absolute inset-0 -z-20 bg-[linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] bg-[size:32px_32px]" />
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_0%,#141833_75%)]" />
            <div aria-hidden className={`${slab.className} pointer-events-none absolute inset-0 -z-10 hidden select-none text-white/[.13] md:block`}>
              <span className="absolute left-[7%] top-[24%] text-3xl">∫₀<sup>π</sup> sin x dx = 2</span>
              <span className="absolute right-[8%] top-[20%] text-3xl">e<sup>iπ</sup> + 1 = 0</span>
              <span className="absolute bottom-[20%] left-[10%] text-2xl">ⁿC<sub>r</sub> = n! / r!(n−r)!</span>
              <span className="absolute bottom-[24%] right-[9%] text-2xl">d/dx (sin x) = cos x</span>
            </div>
          </>
        )}
        <div className="mx-auto max-w-4xl">
          <Kicker onDark>{badge}</Kicker>
          <h1 className={`${slab.className} mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-balance sm:text-6xl lg:text-7xl`}>{title}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-200 sm:text-xl">{subtitle}</p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href={ctaLink} style={ctaStyle} className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-7 py-4 text-sm font-bold uppercase tracking-wider text-slate-900 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
              {ctaText}<ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/free-preview" className="inline-flex items-center justify-center rounded-md border border-white/40 px-7 py-4 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Try a free preview
            </Link>
          </div>
          <p className="mt-6 text-sm text-slate-300">Already a student? <Link href="/login" className="font-bold text-white underline-offset-4 hover:underline">Sign in</Link></p>
          <ul className="mt-10 flex flex-wrap justify-center gap-2">
            {EXAMS.map((exam) => <li key={exam} className="rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-sm font-medium text-slate-100">{exam}</li>)}
          </ul>
        </div>
        <a href="#meet-sindhu" aria-label="Scroll to the introduction" className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/60 transition hover:text-white"><ChevronDown className="h-7 w-7" /></a>
      </section>

      {/* "Hello there": the teacher's own introduction. */}
      <section id="meet-sindhu" className="px-4 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div className="relative mx-auto aspect-square w-full max-w-sm">
            <div className="absolute inset-0 translate-x-4 translate-y-4 rounded-2xl bg-amber-400/80" />
            {teacher.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={teacher.photoUrl} alt={teacherName} className="relative h-full w-full rounded-2xl object-cover" />
            ) : (
              <div className="relative grid h-full w-full place-items-center rounded-2xl bg-[#1d2347] bg-[linear-gradient(rgba(255,255,255,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.07)_1px,transparent_1px)] bg-[size:24px_24px]">
                <span className={`${slab.className} text-8xl font-extrabold text-white`}>{initials}</span>
              </div>
            )}
          </div>
          <div>
            <Kicker>Hello there</Kicker>
            <h2 className={`${slab.className} mt-3 text-3xl font-bold tracking-tight sm:text-5xl`}>I’m {teacherName}</h2>
            <div className="mt-6 space-y-4 text-lg leading-8 text-slate-600 dark:text-slate-300">
              {bio.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </div>
            <dl className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[['Classes', '11 and 12'], ['Subject', 'Mathematics'], ['Exams', 'Boards, JEE, NDA, CUET']].map(([term, detail]) => (
                <div key={term} className="border-l-4 border-amber-400 pl-4">
                  <dt className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">{term}</dt>
                  <dd className="mt-1 font-semibold">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Open batches, in place of the template's "Popular courses". */}
      {facts?.openBatches?.length ? (
        <section className="bg-slate-50 px-4 py-20 dark:bg-white/[.03] sm:px-8 lg:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionTitle center kicker="Now open" title="Batches for this year" intro="Join the batch for your class. Every batch is taught by Sindhu and works in the same app." />
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {facts.openBatches.map((batch) => (
                <article key={batch.name} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-[#151933]">
                  <div className="flex items-center justify-between bg-[#1d2347] px-6 py-5 text-white">
                    <div className="flex items-center gap-3"><GraduationCap className="h-6 w-6 text-amber-300" /><span className="font-bold">{batch.classLabel ?? 'Mathematics'}</span></div>
                    {batch.year && <span className="flex items-center gap-1.5 text-sm text-slate-300"><CalendarDays className="h-4 w-4" />{batch.year}</span>}
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className={`${slab.className} text-2xl font-bold`}>{batch.name}</h3>
                    <ul className="mt-4 flex-1 space-y-2 text-slate-600 dark:text-slate-300">
                      <li>Taught by Sindhu</li>
                      <li>Past papers, practice and tests in the app</li>
                      <li>Progress parents can see</li>
                    </ul>
                    <Link href={ctaLink} style={ctaStyle} className="mt-6 inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-5 py-3 text-sm font-bold uppercase tracking-wider text-slate-900 transition hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
                      Join this batch<ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Counters band. */}
      <section className="bg-[#141833] px-4 py-14 text-white sm:px-8">
        <dl className={`mx-auto grid max-w-6xl gap-8 text-center ${stats.length >= 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
          {stats.map((stat: any, i: number) => (
            <div key={i}>
              <dt className="sr-only">{stat.label}</dt>
              <dd className={`${slab.className} text-4xl font-extrabold tabular-nums text-amber-300 sm:text-5xl`}>{stat.value}</dd>
              <dd className="mt-2 text-sm font-semibold uppercase tracking-widest text-slate-300">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* What the app does: the template's six-up icon grid. */}
      <section className="px-4 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <SectionTitle center kicker="In the Mathswiz app" title="Everything for the course, in one place" intro="What you study in class carries on at home, on your phone or laptop." />
          <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {defaultFeatures.map(({ Icon, title: featureTitle, description }, i) => {
              const custom = customFeatures?.[i] ?? {};
              return (
                <article key={featureTitle} className="flex gap-5">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300"><Icon className="h-6 w-6" /></span>
                  <div>
                    <h3 className="text-lg font-bold">{custom.title || featureTitle}</h3>
                    <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{custom.description || description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why choose me. */}
      <section className="bg-slate-50 px-4 py-20 dark:bg-white/[.03] sm:px-8 lg:py-28">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionTitle kicker="Why learn with Sindhu" title="A teacher who knows where each student stands" />
            <ol className="mt-10 space-y-8">
              {reasons.map((reason, i) => (
                <li key={reason.title} className="flex gap-5">
                  <span className={`${slab.className} grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#1d2347] text-lg font-bold text-amber-300`}>{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-bold">{reason.title}</h3>
                    <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{reason.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          {/* An illustration of the topic view, labelled as an example so nobody reads it as real results. */}
          <figure className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-[#151933] sm:p-8">
            <figcaption className="flex items-center justify-between">
              <span className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Topic mastery</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-300">Example</span>
            </figcaption>
            <ul className="mt-6 space-y-5">
              {[['Limits and derivatives', 82], ['Conic sections', 64], ['Permutations and combinations', 47], ['Complex numbers', 71]].map(([topic, pct]) => (
                <li key={topic as string}>
                  <div className="flex justify-between text-sm font-semibold"><span>{topic}</span><span className="tabular-nums text-slate-500 dark:text-slate-400">{pct}%</span></div>
                  <div className="mt-2 h-2.5 rounded-full bg-slate-100 dark:bg-white/10"><div className="h-2.5 rounded-full bg-amber-400" style={{ width: `${pct}%` }} /></div>
                </li>
              ))}
            </ul>
            <p className="mt-6 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><BrainCircuit className="h-4 w-4 text-amber-600 dark:text-amber-300" />Weakest topic first: the next practice set starts there.</p>
          </figure>
        </div>
      </section>

      {/* Students' words: shown only once real testimonials are added in the website editor. */}
      {testimonials.length > 0 && (
        <section className="px-4 py-20 sm:px-8 lg:py-28">
          <div className="mx-auto max-w-6xl">
            <SectionTitle center kicker="What students say" title="In their own words" />
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {testimonials.slice(0, 3).map((t: any, i: number) => (
                <figure key={t.id ?? i} className="rounded-xl border border-slate-200 p-7 dark:border-white/10">
                  <blockquote className="text-lg leading-8 text-slate-700 dark:text-slate-200">“{t.comment || t.quote}”</blockquote>
                  <figcaption className="mt-6 border-t border-slate-100 pt-5 dark:border-white/10">
                    <p className="font-bold">{t.name}</p>
                    {t.role && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.role}</p>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Ask about joining: saved to the Lead CRM, with call, WhatsApp and email beside it. */}
      <EnquirySection contact={contact} headingClass={slab.className} brandStyle={ctaStyle} />

      {/* Questions people ask. */}
      <section className="px-4 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-3xl">
          <SectionTitle center kicker="Questions" title="Before you join" />
          <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200 dark:divide-white/10 dark:border-white/10">
            {faqs.map((faq) => (
              <details key={faq.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500">
                  {faq.q}<ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Last call to action. */}
      <section className="px-4 pb-20 sm:px-8 lg:pb-28">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 rounded-2xl bg-[#141833] bg-[linear-gradient(rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[size:28px_28px] px-7 py-12 text-white md:flex-row md:items-center md:px-12">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-amber-300"><Users className="h-4 w-4" />{institute}</p>
            <h2 className={`${slab.className} mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl`}>Ready to start maths with Sindhu?</h2>
            <p className="mt-3 text-lg text-slate-300">Create your account, then join your batch with the code Sindhu gives you.</p>
            <p className="mt-2 text-slate-300">Not sure yet? <a href="#enquire" className="font-bold text-white underline underline-offset-4 hover:text-amber-300">Ask Sindhu a question first</a>.</p>
          </div>
          <Link href={ctaLink} style={ctaStyle} className="inline-flex shrink-0 items-center gap-2 rounded-md bg-amber-400 px-7 py-4 text-sm font-bold uppercase tracking-wider text-slate-900 transition hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
            {ctaText}<ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
