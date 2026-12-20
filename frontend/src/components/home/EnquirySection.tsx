'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Loader2, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { ENQUIRY_CLASSES, ENQUIRY_EXAMS, ENQUIRY_ROLES, ENQUIRY_WANTS } from '@/lib/enquiry';
import type { SiteContact } from '@/lib/site-contact';

/**
 * "Ask about joining": a visitor leaves a name and number and Sindhu calls back. Saved as a lead in the Lead CRM
 * (app/api/enquiries). Beside it, the ways to reach her straight away: a call, WhatsApp or email, and a way to join
 * at once. It closes the home page, on a torn ink sheet (styles: app/public-site.css).
 */

const WHATSAPP_HELLO = "Hello Sindhu, I'd like to know about your Class 11 / 12 maths classes.";

type Fields = Record<string, string>;
const EMPTY: Fields = { name: '', phone: '', email: '', role: 'Student', studentClass: '', exam: '', wants: 'Joining a batch', message: '', website: '' };

interface EnquiryProps { contact: SiteContact; brandStyle?: React.CSSProperties; joinHref?: string; joinText?: string }

export default function EnquirySection({ contact, brandStyle, joinHref = '/register', joinText = 'Join a batch' }: EnquiryProps) {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Fields>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [formError, setFormError] = useState('');
  const [thanks, setThanks] = useState('');

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFields((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: '' }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    setFormError('');
    try {
      const body = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== ''));
      const res = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setThanks(json.message || 'Thank you. Sindhu will be in touch soon.');
        setState('sent');
        return;
      }
      setErrors(json.fields ?? {});
      setFormError(res.status === 429 ? 'Too many tries from this connection. Please wait a minute, or call or WhatsApp instead.' : json.error || 'Your message could not be sent. Please try again.');
    } catch {
      setFormError('No connection. Please check your internet, or call or WhatsApp instead.');
    }
    setState('idle');
  }

  const fieldError = (key: string) => errors[key] ? <p id={`enquiry-${key}-error`} className="hm-field__error">{errors[key]}</p> : null;
  const aria = (key: string) => ({ 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? `enquiry-${key}-error` : undefined });

  return (
    <section id="enquire" className="hm-inksheet" aria-labelledby="enquire-title">
      <div className="hm-inksheet__paper">
        <div className="hm-container hm-enquire">
          {/* Reach Sindhu now, or join. */}
          <div className="hm-enquire__intro">
            <h2 id="enquire-title">Talk to Sindhu before you join</h2>
            <p className="lead">Ask about batches, timings, fees or a demo class. Leave your number and she will call or message you back, or reach her now.</p>
            <ul className="hm-contacts">
              {contact.whatsapp && (
                <li>
                  <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(WHATSAPP_HELLO)}`} target="_blank" rel="noopener noreferrer" className="hm-contact">
                    <span className="hm-contact__icon"><MessageCircle aria-hidden /></span>
                    <span><b>WhatsApp</b><span>Opens a chat with Sindhu</span></span>
                  </a>
                </li>
              )}
              {contact.callNumber && (
                <li>
                  <a href={`tel:${contact.callNumber}`} className="hm-contact">
                    <span className="hm-contact__icon hm-contact__icon--pear"><Phone aria-hidden /></span>
                    <span><b>Call</b><span className="num">{contact.phoneText}</span></span>
                  </a>
                </li>
              )}
              <li>
                <a href={`mailto:${contact.email}?subject=${encodeURIComponent('Maths classes enquiry')}`} className="hm-contact">
                  <span className="hm-contact__icon hm-contact__icon--sugar"><Mail aria-hidden /></span>
                  <span><b>Email</b><span>{contact.email}</span></span>
                </a>
              </li>
            </ul>
            <div className="hm-enquire__join">
              <p>Ready already?</p>
              <Link href={joinHref} style={brandStyle} className="hm-btn hm-btn--primary">{joinText}<ArrowRight aria-hidden /></Link>
            </div>
          </div>

          {/* Leave your number. */}
          {state === 'sent' ? (
            <div role="status" className="hm-form hm-form--done">
              <CheckCircle2 className="hm-done-icon" aria-hidden />
              <h3>Message sent</h3>
              <p className="lead">{thanks}</p>
              <button type="button" onClick={() => { setFields(EMPTY); setState('idle'); }} className="hm-textbtn">Send another question</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="hm-form">
              <div className="hm-form__wide hm-form__head">
                <h3>Leave your number</h3>
                <p>Only Sindhu sees it. No spam, and you are not signed up for anything.</p>
              </div>

              <div className="hm-field">
                <label htmlFor="enquiry-name">Name</label>
                <input id="enquiry-name" name="name" autoComplete="name" required value={fields.name} onChange={set('name')} className="hm-input" {...aria('name')} />
                {fieldError('name')}
              </div>
              <div className="hm-field">
                <label htmlFor="enquiry-phone">Mobile number</label>
                <input id="enquiry-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required placeholder="10 digits" value={fields.phone} onChange={set('phone')} className="hm-input" {...aria('phone')} />
                {fieldError('phone')}
              </div>

              <div className="hm-field hm-form__wide">
                <fieldset>
                  <legend>I am</legend>
                  <div className="hm-choice">
                    {ENQUIRY_ROLES.map((r) => (
                      <label key={r}>
                        <input type="radio" name="role" value={r} checked={fields.role === r} onChange={set('role')} />
                        {r === 'Parent' ? 'A parent' : 'A student'}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="hm-field">
                <label htmlFor="enquiry-class">Class</label>
                <select id="enquiry-class" name="studentClass" value={fields.studentClass} onChange={set('studentClass')} className="hm-input">
                  <option value="">Choose</option>
                  {ENQUIRY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="hm-field">
                <label htmlFor="enquiry-exam">Preparing for</label>
                <select id="enquiry-exam" name="exam" value={fields.exam} onChange={set('exam')} className="hm-input">
                  <option value="">Choose</option>
                  {ENQUIRY_EXAMS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>

              <div className="hm-field">
                <label htmlFor="enquiry-wants">I&rsquo;d like to know about</label>
                <select id="enquiry-wants" name="wants" value={fields.wants} onChange={set('wants')} className="hm-input">
                  {ENQUIRY_WANTS.map((w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </div>
              <div className="hm-field">
                <label htmlFor="enquiry-email">Email <span className="opt">(optional)</span></label>
                <input id="enquiry-email" name="email" type="email" autoComplete="email" value={fields.email} onChange={set('email')} className="hm-input" {...aria('email')} />
                {fieldError('email')}
              </div>

              <div className="hm-field hm-form__wide">
                <label htmlFor="enquiry-message">Your question <span className="opt">(optional)</span></label>
                <textarea id="enquiry-message" name="message" rows={3} maxLength={1000} value={fields.message} onChange={set('message')} className="hm-input" {...aria('message')} />
                {fieldError('message')}
              </div>

              {/* Hidden from people; bots fill it in. */}
              <div aria-hidden="true" className="hm-honeypot">
                <label htmlFor="enquiry-website">Website</label>
                <input id="enquiry-website" name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set('website')} />
              </div>

              <div className="hm-form__wide hm-form__send">
                <button type="submit" disabled={state === 'sending'} style={brandStyle} className="hm-btn hm-btn--primary">
                  {state === 'sending' ? <Loader2 className="hm-spin" aria-hidden /> : <Send aria-hidden />}
                  {state === 'sending' ? 'Sending' : 'Send to Sindhu'}
                </button>
                {formError && <p role="alert" className="hm-form__alert">{formError}</p>}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
