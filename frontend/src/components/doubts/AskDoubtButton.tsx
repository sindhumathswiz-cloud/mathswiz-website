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
        className={`app-secondary ${className}`}>
        <HelpCircle className="h-4 w-4" aria-hidden="true" />Ask a doubt
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
            <div className="mb-3 flex items-start justify-between gap-4">
              <div>
                <h2 id={titleId} className="font-display text-2xl font-semibold text-foreground">Ask a doubt</h2>
                <p className="mt-1 text-sm text-muted-ink">{questionId ? 'About this question.' : 'About anything in Mathematics.'} You&apos;ll see your teacher&apos;s reply on <Link href="/student/doubts" className="font-bold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">My Doubts</Link>.</p>
              </div>
              <button type="button" onClick={close} aria-label="Close" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-border-subtle"><X className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <label htmlFor={textId} className="sr-only">Your doubt</label>
            <textarea id={textId} value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000}
              placeholder="Which step don't you follow? What did you try?"
              className="app-field py-2" />
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => fileRef.current?.click()} className="app-secondary">
                <Camera className="h-4 w-4" aria-hidden="true" />{photo ? 'Change photo' : 'Add a photo of your working'}
              </button>
              {photo && <span className="max-w-[12rem] truncate text-sm text-muted-ink">{photo.name}</span>}
            </div>
            <button type="button" onClick={send} disabled={sending}
              className="app-primary mt-5 w-full">
              {sending ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}Send to your teacher
            </button>
          </div>
        </div>
      )}
    </>
  );
}
