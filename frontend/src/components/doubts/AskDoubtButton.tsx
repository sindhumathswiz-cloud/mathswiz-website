'use client';

import { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, HelpCircle, Loader2, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { downscalePhoto } from '@/lib/image-downscale';
import { readJsonResponse } from '@/lib/http-json';

/**
 * "Ask a doubt" on a question: the student writes what confuses them (and can add a photo of their working), and it
 * goes to their batch teacher. An AI drafts an answer for the teacher to check; the student sees the teacher's reply
 * on My Doubts.
 */
export default function AskDoubtButton({ questionId, className = '' }: { questionId?: string | null; className?: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const textId = useId();

  const close = () => { setOpen(false); setText(''); setPhoto(null); };

  const send = async () => {
    if (!text.trim() && !photo) { toast.error('Write your doubt, or attach a photo of it.'); return; }
    setSending(true);
    try {
      const form = new FormData();
      form.set('content', text.trim());
      if (questionId) form.set('questionId', questionId);
      if (photo) form.set('photo', await downscalePhoto(photo));
      const response = await fetch('/api/student/queries', { method: 'POST', body: form });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) { toast.error(body?.error || 'Could not send your doubt. Try again.'); return; }
      toast.success('Sent to your teacher. The reply will appear on My Doubts.');
      close();
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2 rounded-xl border border-amber-200 px-4 py-2 text-sm font-bold text-amber-700 hover:bg-amber-50 dark:border-accent-warm/30 dark:text-accent-warm dark:hover:bg-accent-warm/10 ${className}`}>
        <HelpCircle className="h-4 w-4" />Ask a doubt
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-surface">
            <div className="mb-3 flex items-start justify-between gap-4">
              <div>
                <h2 id={titleId} className="font-display text-xl font-black text-slate-900 dark:text-white">Ask a doubt</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{questionId ? 'About this question.' : 'About anything in maths.'} You&apos;ll see your teacher&apos;s reply on <Link href="/student/doubts" className="font-bold underline">My Doubts</Link>.</p>
              </div>
              <button type="button" onClick={close} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
            </div>
            <label htmlFor={textId} className="sr-only">Your doubt</label>
            <textarea id={textId} value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000}
              placeholder="Which step don't you follow? What did you try?"
              className="w-full rounded-xl border px-3 py-2 text-sm dark:border-white/10 dark:bg-background" />
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5">
                <Camera className="h-4 w-4" />{photo ? 'Change photo' : 'Add a photo of your working'}
              </button>
              {photo && <span className="max-w-[12rem] truncate text-xs text-slate-500">{photo.name}</span>}
            </div>
            <button type="button" onClick={send} disabled={sending}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-brand">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Send to your teacher
            </button>
          </div>
        </div>
      )}
    </>
  );
}
