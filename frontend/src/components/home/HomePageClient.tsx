'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import {
  ArrowRight, BookOpen, ClipboardCheck, HeartHandshake, LineChart, MessageCircleQuestion, NotebookPen, Plus,
} from 'lucide-react';
import EnquirySection from '@/components/home/EnquirySection';
import { siteContact } from '@/lib/site-contact';
import { CLASSPLUS_TESTIMONIALS } from '@/lib/testimonials';

/**
 * The public home page, built for one job: a Class 11 or 12 student, or their parent, deciding to join a batch.
 * In order: the promise and the two actions; Sindhu herself; this year's open batches; the numbers; the app at work
 * (a real capture of the free preview); students' own words; questions people ask; and the close, where they ask
 * Sindhu a question or join. Styles: app/public-site.css (the .hm cut-paper look).
 *
 * Everything shown is real: counts and batches come from the database (see app/page.tsx), the website editor can
 * override the text, and testimonials are only ever ones real students or parents gave.
 */

interface OpenBatch { name: string; classLabel: string | null; year: string | null }
export interface HomeFacts { approvedQuestions: number; publishedBooks: number; openBatches: OpenBatch[] }
interface HomePageClientProps { content?: any; globalSettings?: any; isPreview?: boolean; facts?: HomeFacts }

const EXAMS = ['CBSE boards', 'JEE Main & Advanced', 'NDA', 'CUET'];

const defaultFeatures = [
  { Icon: BookOpen, title: 'Real past papers', description: 'Board and entrance questions by year and chapter, with solutions.' },
  { Icon: ClipboardCheck, title: 'Practice and mock tests', description: 'Chapter practice and full mock tests, marked the moment you finish.' },
  { Icon: MessageCircleQuestion, title: 'Doubts, any time', description: 'Ask the doubt helper, or send the question to Sindhu.' },
  { Icon: NotebookPen, title: 'A notebook of your mistakes', description: 'Every wrong answer is saved, so revision starts there.' },
  { Icon: LineChart, title: 'Progress you can see', description: 'Mastery for every topic, test by test.' },
  { Icon: HeartHandshake, title: 'Parents stay in the loop', description: 'Parents see progress and fees on their own dashboard.' },
];

const reasons = [
  { title: 'One teacher, from the first class to the exam', description: 'Sindhu teaches every class in your batch, and her dashboard shows her which topics each student is stuck on.' },
  { title: 'Practice for the exam you are sitting', description: 'Boards, JEE, NDA and CUET ask in different ways. Practice and tests follow the paper you are preparing for.' },
  { title: 'Nothing lost between class and home', description: 'Practice, tests, recorded classes and doubts are all in the app, so you carry on exactly where class left off.' },
];

const faqs = [
  { q: 'How do I join a batch?', a: 'Create an account with your mobile number, then enter the batch code Sindhu gives you. Your place is confirmed once she accepts the request.' },
  { q: 'Which exams do you prepare for?', a: 'Class 11 and 12 mathematics for the CBSE boards, JEE Main and Advanced, NDA and CUET.' },
  { q: 'How much are the fees?', a: '₹999 a month, or ₹9,999 for the year. The fees page has what each plan includes.', href: '/pricing', more: 'See the fees' },
  { q: 'How are fees paid?', a: 'By UPI. Pay from the app, enter your UPI reference, and the fee shows as paid once Sindhu confirms it.' },
  { q: 'Can parents follow progress?', a: 'Yes. A parent account shows the student’s tests, progress and fees.' },
  { q: 'Can I see the app before joining?', a: 'Yes. The free preview opens the first chapter of Class 11 or 12, with no account needed.', href: '/free-preview', more: 'Open the free preview' },
];

/** Whether dark ink reads better than light on the editor's brand colour (a hex value), by WCAG relative luminance. */
export function brandIsLight(colour: string): boolean {
  const hex = colour.trim().replace(/^#/, '');
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(full)) return false;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast against near-white text versus near-black text: pick whichever is higher.
  return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05);
}

export default function HomePageClient({ content = {}, globalSettings = {}, facts }: HomePageClientProps) {
  const hero = content.hero ?? {};
  const teacher = content.teacher ?? {};
  // The admin's chosen brand colour, when set, replaces the pear yellow on the main buttons.
  const brand: string | undefined = globalSettings.mainColor;
  const ctaStyle = brand
    ? ({ '--hm-cta': brand, '--hm-cta-ink': brandIsLight(brand) ? 'var(--color-ink)' : 'var(--color-on-ink)', '--hm-cta-edge': `color-mix(in oklab, ${brand} 70%, var(--color-ink))` } as CSSProperties)
    : undefined;

  const title = hero.title || 'Class 11 & 12 maths, taught by Sindhu.';
  const subtitle = hero.subtitle || 'Small batches for the CBSE boards, JEE, NDA and CUET, with past papers, practice, tests and progress together in one app.';
  const badge = String(hero.badgeText || hero.badge || 'Class 11, Class 12, Maths').replace(/\s*·\s*/g, ', ');
  const ctaText = hero.ctaText || hero.primaryButton?.text || 'Join a batch';
  const requestedCtaLink = hero.ctaLink || hero.primaryButton?.link || '/register';
  // Older homepage records used /signup; registration lives at /register.
  const ctaLink = requestedCtaLink === '/signup' ? '/register' : requestedCtaLink;
  const heroImage: string | undefined = hero.heroImage && !/unsplash\.com/.test(hero.heroImage) ? hero.heroImage : undefined;

  const customFeatures = Array.isArray(content.features?.items) && content.features.items.length ? content.features.items : null;
  const editorTestimonials = (Array.isArray(content.testimonials?.items) ? content.testimonials.items : [])
    .filter((t: any) => (t.comment || t.quote)?.trim() && t.name?.trim() && t.name !== 'New Student')
    .map((t: any) => ({ name: t.name, role: t.role, quote: t.comment || t.quote, photoUrl: t.image || t.photoUrl }));
  const testimonials = editorTestimonials.length ? editorTestimonials : CLASSPLUS_TESTIMONIALS;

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

  return (
    <div data-theme="hum" className="hm">
      {/* The promise, the two actions, and the signature: a maths identity in card stock. */}
      <section className="hm-hero">
        <div className="hm-container hm-hero__grid">
          <div className="hm-hero__text">
            <h1>{title}</h1>
            <p className="lead">{subtitle}</p>
            <div className="hm-hero__actions">
              <Link href={ctaLink} style={ctaStyle} className="hm-btn hm-btn--primary">{ctaText}<ArrowRight aria-hidden /></Link>
              <Link href="/free-preview" className="hm-btn">Try a free preview</Link>
            </div>
            <div className="hm-hero__aside">
              <p>Already a student? <Link href="/login" className="hm-link">Sign in</Link></p>
              <p>Not sure yet? <a href="#enquire" className="hm-link">Ask Sindhu a question</a></p>
            </div>
          </div>

          {heroImage ? (
            <div className="hm-desk">
              <div className="hm-desk__mat" aria-hidden><i /></div>
              <div className="hm-hero__photo" data-slot="hero" data-alt="A photograph of Sindhu's class">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={heroImage} alt="" fetchPriority="high" />
              </div>
            </div>
          ) : (
            <div className="hm-desk">
              <div className="hm-desk__mat" aria-hidden><i /></div>
              <figure className="hm-desk__sheet">
                <div className="hm-desk__card">
                  <p className="hm-desk__label">{badge}</p>
                  <ol className="hm-tiles" aria-label="sin squared x plus cos squared x equals 1">
                    <li className="hm-tile hm-tile--pear" aria-hidden>sin<sup>2</sup>x</li>
                    <li className="hm-tile hm-tile--op" aria-hidden><Plus width={32} height={32} /></li>
                    <li className="hm-tile hm-tile--coral" aria-hidden>cos<sup>2</sup>x</li>
                    <li className="hm-tile hm-tile--op" aria-hidden>=</li>
                    <li className="hm-tile hm-tile--mint" aria-hidden>1</li>
                  </ol>
                </div>
                <figcaption className="hm-desk__strip">
                  <p>Boards, JEE, NDA and CUET each ask it differently. Sindhu teaches all four.</p>
                  <ul aria-label="Exams">
                    {EXAMS.map((exam) => <li key={exam} className="hm-pill">{exam}</li>)}
                  </ul>
                </figcaption>
              </figure>
            </div>
          )}
        </div>
      </section>

      {/* Sindhu, in her own words, and why students learn with her. */}
      <section id="meet-sindhu" className="hm-section hm-section--band">
        <div className="hm-container hm-split">
          <div className="hm-split__text">
            <h2>I&rsquo;m {teacherName}</h2>
            {bio.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            <dl className="hm-facts">
              {[['Classes', '11 and 12'], ['Subject', 'Mathematics'], ['Exams', 'Boards, JEE, NDA, CUET']].map(([term, detail]) => (
                <div key={term}><dt>{term}</dt><dd>{detail}</dd></div>
              ))}
            </dl>
          </div>
          {teacher.photoUrl ? (
            <div className="hm-portrait" data-slot="teacher" data-alt="A photograph of Sindhu">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={teacher.photoUrl} alt={teacherName} loading="lazy" />
            </div>
          ) : (
            <ol className="hm-reasons" aria-label="Why learn with Sindhu">
              {reasons.map((reason) => (
                <li key={reason.title}><div><h3>{reason.title}</h3><p>{reason.description}</p></div></li>
              ))}
            </ol>
          )}
        </div>
        {teacher.photoUrl && (
          <div className="hm-container hm-after">
            <ol className="hm-steps" aria-label="Why learn with Sindhu">
              {reasons.map((reason) => <li key={reason.title}><h3>{reason.title}</h3><p>{reason.description}</p></li>)}
            </ol>
          </div>
        )}
      </section>

      {/* This year's open batches. */}
      {facts?.openBatches?.length ? (
        <section id="batches" className="hm-section">
          <div className="hm-container">
            <div className="hm-head hm-head--split">
              <h2>Batches for this year</h2>
              <p className="lead">Join the batch for your class. Every batch is taught by Sindhu and works in the same app.</p>
            </div>
            <ul className="hm-batches">
              {facts.openBatches.map((batch) => (
                <li key={batch.name} className="hm-batch">
                  <div className="hm-batch__top">
                    <span className="hm-batch__class">{batch.classLabel ?? 'Mathematics'}</span>
                    {batch.year && <span className="hm-batch__year num">{batch.year}</span>}
                  </div>
                  <div>
                    <h3>{batch.name}</h3>
                    <ul>
                      <li>Taught by Sindhu</li>
                      <li>Past papers, practice and tests in the app</li>
                      <li>Progress parents can see</li>
                    </ul>
                  </div>
                  <Link href={ctaLink} style={ctaStyle} className="hm-btn hm-btn--primary">Join this batch<ArrowRight aria-hidden /></Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* The numbers, on one pear sheet. */}
      <section className="hm-pear" aria-label="Mathswiz in numbers">
        <div className="hm-pear__paper">
          <div className="hm-pear__inner">
            <dl className="hm-container hm-figures" style={{ '--n': stats.length } as CSSProperties}>
              {stats.map((stat: any, i: number) => (
                <div key={i}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* The app at work: the real free preview, then what it does. */}
      <section id="app" className="hm-section">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>Everything for the course, in one app</h2>
            <p className="lead">What you study in class carries on at home, on your phone or laptop. <Link href="/free-preview" className="hm-link">Open the free preview</Link> to try it.</p>
          </div>
          <figure className="hm-shot__wrap">
            <div className="hm-shot" data-slot="app" data-kind="product" data-alt="The student dashboard in the free preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/home/app-free-preview.webp" width={2000} height={723} alt="The Mathswiz student dashboard: Class 11 and 12, practice, flashcards and a chapter mock, with today's next step." loading="lazy" />
            </div>
            <figcaption>The free preview, open to anyone. Students see every chapter once they join.</figcaption>
          </figure>
          <ul className="hm-features">
            {defaultFeatures.map(({ Icon, title: featureTitle, description }, i) => {
              const custom = customFeatures?.[i] ?? {};
              return (
                <li key={featureTitle}>
                  <Icon aria-hidden />
                  <div><h3>{custom.title || featureTitle}</h3><p>{custom.description || description}</p></div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Students' and parents' own words: only ever real ones. */}
      {testimonials.length > 0 && (
        <section id="stories" className="hm-section hm-section--band">
          <div className="hm-container">
            <div className="hm-head"><h2>In their own words</h2></div>
            <ul className="hm-quotes">
              {testimonials.slice(0, 7).map((t: any, i: number) => (
                <li key={`${t.name}-${i}`}>
                  <figure className={`hm-quote${i === 0 ? ' hm-quote--lead' : ''}`}>
                    <blockquote>&ldquo;{t.quote}&rdquo;</blockquote>
                    <figcaption>
                      {t.photoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={t.photoUrl} alt="" width={48} height={48} loading="lazy" />
                      )}
                      <span><b>{t.name}</b>{t.role && <span>{t.role}</span>}</span>
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Questions people ask. */}
      <section id="questions" className="hm-section">
        <div className="hm-container hm-rowsplit">
          <div className="hm-head">
            <h2>Before you join</h2>
            <p className="lead">Anything else? <a href="#enquire" className="hm-link">Ask Sindhu</a> and she will reply.</p>
          </div>
          <div className="hm-rows">
            {faqs.map((faq) => (
              <details key={faq.q} className="hm-faq">
                <summary>{faq.q}<Plus aria-hidden /></summary>
                <p>
                  {faq.a}
                  {faq.href && <> <Link href={faq.href} className="hm-link">{faq.more}</Link></>}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* The close: ask Sindhu a question (saved to the Lead CRM), call, WhatsApp, email, or join now. */}
      <EnquirySection contact={contact} brandStyle={ctaStyle} joinHref={ctaLink} joinText={ctaText} />
    </div>
  );
}
