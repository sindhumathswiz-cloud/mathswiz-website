'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { ArrowRight, CheckCircle2, Plus } from 'lucide-react';
import EnquirySection from '@/components/home/EnquirySection';
import { siteContact, type SiteContact } from '@/lib/site-contact';
import { lines, mergeText, pairItems, paragraphs, type PageText } from '@/lib/site-text';
import { CLASSPLUS_TESTIMONIALS } from '@/lib/testimonials';

/**
 * The public home page, built for one job: a Class 11 or 12 student, or their parent, deciding to join a batch.
 * In order: the promise and the two actions; Sindhu herself; this year's open batches, with website-only access under
 * them; how the course works; the numbers; the app at work (a real capture of the free preview) with what students and
 * parents get; students' own words; questions people ask; and the close. Batch fees are given on request, so every
 * "Join a batch" leads to asking Sindhu; the prices on /pricing are for the website only. Styles: app/public-site.css (the .hm cut-paper look).
 *
 * Everything shown is real: counts and batches come from the database (see app/page.tsx), the website editor can
 * override the text, and testimonials are only ever ones real students or parents gave.
 */

interface OpenBatch { name: string; classLabel: string | null; year: string | null }
export interface HomeFacts { approvedQuestions: number; publishedBooks: number; openBatches: OpenBatch[] }
interface HomePageClientProps { content?: any; globalSettings?: any; isPreview?: boolean; facts?: HomeFacts; text?: PageText<'home'>; contact?: SiteContact }

// Questions that end in a link, matched by their wording: an edited question keeps its link only while unchanged.
const FAQ_LINKS: Record<string, { href: string; more: string }> = {
  "How much are the batch fees?": { href: "#enquire", more: "Ask Sindhu" },
  "What do the fees on this website cover?": { href: "/pricing", more: "Compare the two" },
  "Can I see the app before joining?": { href: "/free-preview", more: "Open the free preview" },
};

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

export default function HomePageClient({ content = {}, globalSettings = {}, facts, text: edited, contact: siteWideContact }: HomePageClientProps) {
  // The wording set in the website editor (lib/site-text.ts); older per-page content below still overrides it.
  const t = edited ?? mergeText('home', null);
  const hero = content.hero ?? {};
  const teacher = content.teacher ?? {};
  // The admin's chosen brand colour, when set, replaces the pear yellow on the main buttons.
  const brand: string | undefined = globalSettings.mainColor;
  const ctaStyle = brand
    ? ({ '--hm-cta': brand, '--hm-cta-ink': brandIsLight(brand) ? 'var(--color-ink)' : 'var(--color-on-ink)', '--hm-cta-edge': `color-mix(in oklab, ${brand} 70%, var(--color-ink))` } as CSSProperties)
    : undefined;

  const title = hero.title || t.heroTitle;
  const subtitle = hero.subtitle || t.heroSubtitle;
  const badge = String(hero.badgeText || hero.badge || t.heroBadge).replace(/\s*·\s*/g, ', ');
  const ctaText = hero.ctaText || hero.primaryButton?.text || t.heroButton;
  const requestedCtaLink = hero.ctaLink || hero.primaryButton?.link || '#enquire';
  // Older homepage records used /signup; registration lives at /register.
  const ctaLink = requestedCtaLink === '/signup' ? '/register' : requestedCtaLink;
  const heroImage: string | undefined = hero.heroImage && !/unsplash\.com/.test(hero.heroImage) ? hero.heroImage : undefined;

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
      ];

  const bio: string[] = typeof teacher.bio === 'string' && teacher.bio.trim()
    ? teacher.bio.split(/\n\s*\n/)
    : paragraphs(t.teacherBio);
  const teacherName: string = teacher.name || t.teacherName;
  const reasons = pairItems(t.reasons);
  const faqs = pairItems(t.faqs);
  // The same contact details the site footer shows (it reads them from content.content.footer).
  const contact = siteWideContact ?? siteContact(content.content?.footer?.contact ?? content.footer?.contact);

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
              <p>{t.websiteTitle} <Link href="/pricing" className="hm-link">{t.websiteButton}</Link></p>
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
                  <p>{t.heroStrip}</p>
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
              {[['Classes', '11 and 12'], ['Subject', 'Mathematics'], ['Builds towards', 'Boards and every competitive exam']].map(([term, detail]) => (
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
                <li key={reason.title}><div><h3>{reason.title}</h3><p>{reason.text}</p></div></li>
              ))}
            </ol>
          )}
        </div>
        {teacher.photoUrl && (
          <div className="hm-container hm-after">
            <ol className="hm-steps" aria-label="Why learn with Sindhu">
              {reasons.map((reason) => <li key={reason.title}><h3>{reason.title}</h3><p>{reason.text}</p></li>)}
            </ol>
          </div>
        )}
      </section>

      {/* This year's open batches. */}
      {facts?.openBatches?.length ? (
        <section id="batches" className="hm-section">
          <div className="hm-container">
            <div className="hm-head hm-head--split">
              <h2>{t.batchesTitle}</h2>
              <p className="lead">{t.batchesLead}</p>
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
                    <ul>{lines(t.batchPoints).map((point) => <li key={point}>{point}</li>)}</ul>
                  </div>
                  <Link href={ctaLink} style={ctaStyle} className="hm-btn hm-btn--primary">{t.batchButton}<ArrowRight aria-hidden /></Link>
                </li>
              ))}
            </ul>
            <div className="hm-alone">
              <h3>{t.websiteTitle}</h3>
              <p>{t.websiteText}</p>
              <Link href="/pricing" className="hm-btn">{t.websiteButton}</Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* How the course works: the same four steps for every chapter. */}
      <section id="how" className="hm-section hm-section--band">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>{t.howTitle}</h2>
            <p className="lead">{t.howLead}</p>
          </div>
          <ol className="hm-steps hm-steps--4">
            {pairItems(t.howSteps).map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}
          </ol>
        </div>
      </section>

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

      {/* The app at work: the real free preview, then what students and parents get from it. */}
      <section id="app" className="hm-section">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>{t.appTitle}</h2>
            <p className="lead">{t.appLead} <Link href="/free-preview" className="hm-link">Open the free preview</Link> to try it.</p>
          </div>
          <figure className="hm-shot__wrap">
            <div className="hm-shot" data-slot="app" data-kind="product" data-alt="The student dashboard in the free preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/home/app-free-preview.webp" width={2000} height={723} alt="The Mathswiz student dashboard: Class 11 and 12, practice, flashcards and a chapter mock, with today's next step." loading="lazy" />
            </div>
            <figcaption>{t.appCaption}</figcaption>
          </figure>
          <ul className="hm-who">
            {[[t.studentsTitle, t.included], [t.parentsTitle, t.parents]].map(([heading, items]) => (
              <li key={heading}>
                <h3>{heading}</h3>
                <ul className="hm-checks">{lines(items).map((item) => <li key={item}><CheckCircle2 aria-hidden />{item}</li>)}</ul>
              </li>
            ))}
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
            <h2>{t.faqTitle}</h2>
            <p className="lead">Anything else? <a href="#enquire" className="hm-link">Ask Sindhu</a> and she will reply.</p>
          </div>
          <div className="hm-rows">
            {faqs.map((faq) => {
              const link = FAQ_LINKS[faq.title];
              return (
                <details key={faq.title} className="hm-faq">
                  <summary>{faq.title}<Plus aria-hidden /></summary>
                  <p>
                    {faq.text}
                    {link && <> <Link href={link.href} className="hm-link">{link.more}</Link></>}
                  </p>
                </details>
              );
            })}
          </div>
        </div>
      </section>

      {/* The close: ask Sindhu a question (saved to the Lead CRM), call, WhatsApp, email, or use a batch code. */}
      <EnquirySection text={t} contact={contact} brandStyle={ctaStyle} />
    </div>
  );
}
