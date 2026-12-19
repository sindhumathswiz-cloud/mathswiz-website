'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { ENQUIRY_CLASSES, ENQUIRY_EXAMS, ENQUIRY_ROLES, ENQUIRY_WANTS } from '@/lib/enquiry';
import type { SiteContact } from '@/lib/site-contact';

/**
 * "Ask about joining": a visitor leaves a name and number and Sindhu calls back. Saved as a lead in the Lead CRM
 * (app/api/enquiries). Beside it, the ways to reach her straight away: a call, WhatsApp or email.
 */

const WHATSAPP_HELLO = "Hello Sindhu, I'd like to know about your Class 11 / 12 maths classes.";

type Fields = Record<string, string>;
const EMPTY: Fields = { name: '', phone: '', email: '', role: 'Student', studentClass: '', exam: '', wants: 'Joining a batch', message: '', website: '' };

const inputClass = 'w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 dark:border-white/15 dark:bg-[#0d0f1c] dark:text-white aria-[invalid=true]:border-red-500';
const labelClass = 'mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200';

export default function EnquirySection({ contact, headingClass, brandStyle }: { contact: SiteContact; headingClass: string; brandStyle?: React.CSSProperties }) {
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

  const fieldError = (key: string) => errors[key] ? <p id={`enquiry-${key}-error`} className="mt-1.5 text-sm text-red-600 dark:text-red-400">{errors[key]}</p> : null;
  const aria = (key: string) => ({ 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? `enquiry-${key}-error` : undefined });

  return (
    <section id="enquire" className="scroll-mt-20 bg-slate-50 px-4 py-20 dark:bg-white/[.03] sm:px-8 lg:py-28">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-[#151933] lg:grid-cols-[.85fr_1.15fr]">
        {/* Reach Sindhu now. */}
        <div className="bg-[#141833] bg-[linear-gradient(rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[size:28px_28px] p-8 text-white sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-amber-300">Ask about joining</p>
          <h2 className={`${headingClass} mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl`}>Talk to Sindhu before you join</h2>
          <p className="mt-4 text-lg leading-8 text-slate-300">Ask about batches, timings, fees or a demo class. Leave your number and she will call or message you back, or reach her now.</p>
          <ul className="mt-8 space-y-3">
            {contact.whatsapp && (
              <li>
                <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(WHATSAPP_HELLO)}`} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-4 rounded-lg border border-white/15 bg-white/5 px-4 py-3.5 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-500 text-white"><MessageCircle className="h-5 w-5" /></span>
                  <span><span className="block font-bold">WhatsApp</span><span className="block text-sm text-slate-300">Opens a chat with Sindhu</span></span>
                </a>
              </li>
            )}
            {contact.callNumber && (
              <li>
                <a href={`tel:${contact.callNumber}`} className="flex items-center gap-4 rounded-lg border border-white/15 bg-white/5 px-4 py-3.5 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-400 text-slate-900"><Phone className="h-5 w-5" /></span>
                  <span><span className="block font-bold">Call</span><span className="block text-sm tabular-nums text-slate-300">{contact.phoneText}</span></span>
                </a>
              </li>
            )}
            <li>
              <a href={`mailto:${contact.email}?subject=${encodeURIComponent('Maths classes enquiry')}`} className="flex items-center gap-4 rounded-lg border border-white/15 bg-white/5 px-4 py-3.5 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white"><Mail className="h-5 w-5" /></span>
                <span className="min-w-0"><span className="block font-bold">Email</span><span className="block break-all text-sm text-slate-300">{contact.email}</span></span>
              </a>
            </li>
          </ul>
        </div>

        {/* Leave your number. */}
        <div className="p-8 sm:p-10">
          {state === 'sent' ? (
            <div role="status" className="flex h-full flex-col items-start justify-center gap-4 py-10">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 dark:text-emerald-400" />
              <h3 className={`${headingClass} text-2xl font-bold`}>Message sent</h3>
              <p className="max-w-md text-lg leading-8 text-slate-600 dark:text-slate-300">{thanks}</p>
              <button type="button" onClick={() => { setFields(EMPTY); setState('idle'); }} className="text-sm font-bold text-amber-700 underline-offset-4 hover:underline dark:text-amber-300">Send another question</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h3 className="text-xl font-bold">Leave your number</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Only Sindhu sees it. No spam, and you are not signed up for anything.</p>
              </div>

              <div>
                <label htmlFor="enquiry-name" className={labelClass}>Name</label>
                <input id="enquiry-name" name="name" autoComplete="name" required value={fields.name} onChange={set('name')} className={inputClass} {...aria('name')} />
                {fieldError('name')}
              </div>
              <div>
                <label htmlFor="enquiry-phone" className={labelClass}>Mobile number</label>
                <input id="enquiry-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required placeholder="10 digits" value={fields.phone} onChange={set('phone')} className={inputClass} {...aria('phone')} />
                {fieldError('phone')}
              </div>

              <fieldset className="sm:col-span-2">
                <legend className={labelClass}>I am</legend>
                <div className="flex gap-3">
                  {ENQUIRY_ROLES.map((r) => (
                    <label key={r} className={`flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold transition ${fields.role === r ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200' : 'border-slate-300 dark:border-white/15'}`}>
                      <input type="radio" name="role" value={r} checked={fields.role === r} onChange={set('role')} className="accent-amber-500" />
                      {r === 'Parent' ? 'A parent' : 'A student'}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label htmlFor="enquiry-class" className={labelClass}>Class</label>
                <select id="enquiry-class" name="studentClass" value={fields.studentClass} onChange={set('studentClass')} className={inputClass}>
                  <option value="">Choose</option>
                  {ENQUIRY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="enquiry-exam" className={labelClass}>Preparing for</label>
                <select id="enquiry-exam" name="exam" value={fields.exam} onChange={set('exam')} className={inputClass}>
                  <option value="">Choose</option>
                  {ENQUIRY_EXAMS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>

              <div>
                <label htmlFor="enquiry-wants" className={labelClass}>I&rsquo;d like to know about</label>
                <select id="enquiry-wants" name="wants" value={fields.wants} onChange={set('wants')} className={inputClass}>
                  {ENQUIRY_WANTS.map((w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="enquiry-email" className={labelClass}>Email <span className="font-normal text-slate-400">(optional)</span></label>
                <input id="enquiry-email" name="email" type="email" autoComplete="email" value={fields.email} onChange={set('email')} className={inputClass} {...aria('email')} />
                {fieldError('email')}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="enquiry-message" className={labelClass}>Your question <span className="font-normal text-slate-400">(optional)</span></label>
                <textarea id="enquiry-message" name="message" rows={3} maxLength={1000} value={fields.message} onChange={set('message')} className={`${inputClass} resize-y`} {...aria('message')} />
                {fieldError('message')}
              </div>

              {/* Hidden from people; bots fill it in. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor="enquiry-website">Website</label>
                <input id="enquiry-website" name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set('website')} />
              </div>

              <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
                <button type="submit" disabled={state === 'sending'} style={brandStyle}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-slate-900 transition hover:bg-amber-300 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
                  {state === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {state === 'sending' ? 'Sending' : 'Send to Sindhu'}
                </button>
                {formError && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{formError}</p>}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
