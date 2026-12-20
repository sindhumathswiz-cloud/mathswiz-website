'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import {
    Save, CheckCircle2, AlertCircle, Upload,
    Loader2, Tag, X, BrainCircuit, ChevronLeft
} from 'lucide-react';
import Link from 'next/link';
import MathRenderer from '@/components/MathRenderer';
import GlobalMathToolbar from '@/components/GlobalMathToolbar';

export default function TeacherQuestionStudio() {
    const { data: session } = useSession();

    // Problem fields
    const [content, setContent] = useState('');
    const [options, setOptions] = useState(['', '', '', '']);
    const [correctAnswer, setCorrectAnswer] = useState('');
    const [explanation, setExplanation] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');

    // Taxonomy
    const [type, setType] = useState('SINGLE_CHOICE');
    const [difficulty, setDifficulty] = useState('MEDIUM');
    const [classLevel, setClassLevel] = useState('Class 12');
    const [subject, setSubject] = useState('Mathematics');
    const [examType, setExamType] = useState('Board');

    // UI state
    const [isAI, setIsAI] = useState(false);
    const [message, setMessage] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const showMsg = (text: string, type: 'error' | 'success') => {
        setMessage({ text, type });
        setTimeout(() => setMessage(null), 4000);
    };

    // Paste handler for AI snippets
    useEffect(() => {
        const onPaste = async (e: ClipboardEvent) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.startsWith('image/')) {
                    const blob = items[i].getAsFile();
                    if (blob) await runAI(blob);
                }
            }
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    const runAI = async (file: File) => {
        setIsAI(true);
        try {
            const reader = new FileReader();
            const base64 = await new Promise<string>(resolve => { reader.onload = e => resolve(e.target!.result as string); reader.readAsDataURL(file); });
            const res = await fetch('/api/extract-vision', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fileBase64: base64, mimeType: file.type })
            });
            const data = await res.json();
            if (data.error) throw new Error(data.details || data.error);
            const q = Array.isArray(data) ? data[0] : data;
            if (q) {
                if (q.questionContent) setContent(q.questionContent);
                if (Array.isArray(q.options)) setOptions([...q.options, '', '', ''].slice(0, 4));
                if (q.correctAnswer) setCorrectAnswer(q.correctAnswer);
                if (q.explanation) setExplanation(q.explanation);
                if (Array.isArray(q.tags)) setTags(prev => [...new Set([...prev, ...q.tags])]);
                showMsg('AI extracted the question successfully!', 'success');
            }
        } catch (err: any) {
            showMsg('AI parse failed: ' + err.message, 'error');
        } finally {
            setIsAI(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleSave = async (status: 'DRAFT' | 'PENDING_REVIEW') => {
        if (!content.trim()) return showMsg('Problem statement cannot be empty.', 'error');
        try {
            const res = await fetch('/api/questions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    content, options: options.some(o => o.trim()) ? options : undefined,
                    correctAnswer: correctAnswer || undefined, explanation: explanation || undefined,
                    type, difficulty, subject, class: classLevel, examType, tags, status,
                    createdById: (session?.user as any)?.id || 'teacher'
                })
            });
            if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Save failed'); }
            showMsg(status === 'DRAFT' ? 'Saved as draft!' : 'Submitted for admin review!', 'success');
            // Reset
            setContent(''); setOptions(['', '', '', '']); setCorrectAnswer(''); setExplanation(''); setTags([]);
        } catch (err: any) {
            showMsg(err.message, 'error');
        }
    };

    const addTag = () => {
        const t = tagInput.trim();
        if (t && !tags.includes(t)) setTags(prev => [...prev, t]);
        setTagInput('');
    };

    return (
        <div className="flex min-h-full flex-col bg-background">

            {/* ── Header ── */}
            <header className="sticky top-0 z-40 flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-4 py-3 sm:px-6">
                <Link href="/teacher/dashboard" aria-label="Back to the dashboard" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    <ChevronLeft className="h-5 w-5" aria-hidden />
                </Link>
                <div className="min-w-0">
                    <h1 className="font-display text-xl font-semibold leading-tight text-foreground">Content Creator Studio</h1>
                    <p className="text-sm text-muted-ink">Teacher Workspace</p>
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
                    {/* Compact math toolbar in header */}
                    <GlobalMathToolbar className="hidden md:block" />
                    <button type="button" onClick={() => handleSave('DRAFT')} className="app-secondary">
                        <Save className="h-4 w-4" aria-hidden /> Draft
                    </button>
                    <button type="button" onClick={() => handleSave('PENDING_REVIEW')} className="app-primary">
                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Submit for Review
                    </button>
                </div>
            </header>

            {/* ── Toast ── */}
            {message && (
                <div role="status" className={`fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white shadow-2xl ${message.type === 'error' ? 'bg-red-700' : 'bg-emerald-700'}`}>
                    {message.type === 'error' ? <AlertCircle className="h-4 w-4" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
                    {message.text}
                </div>
            )}

            <div className="mx-auto mt-6 grid w-full max-w-7xl grid-cols-1 gap-6 px-4 pb-24 sm:px-6 lg:grid-cols-4">

                {/* ── LEFT COLUMN: Taxonomy + AI ── */}
                <div className="space-y-5 lg:col-span-1">

                    {/* AI Smart Snippet Zone */}
                    <section aria-labelledby="snippet-zone" className={PANEL}>
                        <h2 id="snippet-zone" className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-foreground">
                            <BrainCircuit className="h-4 w-4 text-brand" aria-hidden /> AI Snippet Zone
                        </h2>
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isAI}
                            className="group flex aspect-video w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border-subtle bg-surface-muted px-4 text-center transition-colors duration-[var(--dur-micro)] hover:border-brand active:bg-border-subtle disabled:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                            {isAI ? (
                                <>
                                    <Loader2 className="mb-2 h-7 w-7 animate-spin text-brand motion-reduce:animate-none" aria-hidden />
                                    <span className="text-sm font-bold text-brand">Parsing…</span>
                                </>
                            ) : (
                                <>
                                    <Upload className="mb-2 h-7 w-7 text-muted-ink transition-colors duration-[var(--dur-micro)] group-hover:text-brand" aria-hidden />
                                    <span className="text-sm font-bold text-muted-ink">Click to upload or <span className="text-brand">Ctrl+V</span> to paste screenshot</span>
                                </>
                            )}
                        </button>
                        <input type="file" ref={fileInputRef} className="hidden" accept="image/*"
                            onChange={e => { if (e.target.files?.[0]) runAI(e.target.files[0]); }} />
                    </section>

                    {/* Taxonomy */}
                    <section aria-labelledby="categorization" className={`${PANEL} space-y-4`}>
                        <h2 id="categorization" className="border-b border-border-subtle pb-3 font-display text-base font-semibold text-foreground">Categorization</h2>

                        {[
                            { label: 'Class', value: classLevel, setter: setClassLevel, opts: ['Class 12', 'Class 11', 'NDA', 'CUET'] },
                            { label: 'Subject', value: subject, setter: setSubject, opts: ['Mathematics', 'Physics', 'Chemistry'] },
                            { label: 'Exam Type', value: examType, setter: setExamType, opts: ['Board', 'NDA', 'CUET', 'NEET'] },
                            { label: 'Format', value: type, setter: setType, opts: ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'INTEGER', 'SUBJECTIVE'] },
                            { label: 'Difficulty', value: difficulty, setter: setDifficulty, opts: ['EASY', 'MEDIUM', 'HARD'] },
                        ].map(({ label, value, setter, opts }) => (
                            <div key={label}>
                                <label htmlFor={`qb-${label}`} className={LABEL}>{label}</label>
                                <select id={`qb-${label}`} value={value} onChange={e => setter(e.target.value)} className="app-field text-sm font-bold">
                                    {opts.map(o => <option key={o}>{o}</option>)}
                                </select>
                            </div>
                        ))}

                        {/* Tags */}
                        <div>
                            <label htmlFor="qb-tag" className={`${LABEL} flex items-center gap-1`}>
                                <Tag className="h-3.5 w-3.5" aria-hidden /> Tags
                            </label>
                            {tags.length > 0 && (
                                <ul className="mb-2 flex flex-wrap gap-1.5">
                                    {tags.map(t => (
                                        <li key={t} className="flex items-center gap-1 rounded-full bg-indigo-50 py-0.5 pl-2.5 pr-1 text-sm font-bold text-brand dark:bg-brand/15">
                                            {t}
                                            <button type="button" onClick={() => setTags(tags.filter(x => x !== t))} aria-label={`Remove tag ${t}`} className="inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors duration-[var(--dur-micro)] hover:bg-red-100 hover:text-red-700 active:bg-red-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus">
                                                <X className="h-3 w-3" aria-hidden />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <div className="flex gap-2">
                                <input id="qb-tag" type="text" value={tagInput} onChange={e => setTagInput(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                                    placeholder="Type tag & press Enter"
                                    className="app-field min-w-0 flex-1 text-sm" />
                                <button type="button" onClick={addTag} className="app-secondary px-4">Add</button>
                            </div>
                        </div>
                    </section>
                </div>

                {/* ── RIGHT COLUMN: Editor+Preview ── */}
                <div className="space-y-5 lg:col-span-3">

                    {/* Live Student Preview strip */}
                    <section aria-label="Live Preview" className={PANEL}>
                        <p className="mb-2 text-sm font-bold text-muted-ink">Live Preview</p>
                        <div className="min-h-12 select-none text-foreground">
                            <MathRenderer content={content || '*(Start typing below…)*'} />
                        </div>
                    </section>

                    {/* Content field */}
                    <SideBySideField
                        label="Problem Statement (LaTeX)"
                        value={content} onChange={setContent} rows={5}
                    />

                    {/* Options */}
                    <fieldset>
                        <legend className="mb-3 text-sm font-bold text-foreground">Answer Options</legend>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {options.map((opt, oIdx) => (
                                <div key={oIdx} className="space-y-1">
                                    <div className="pl-1 text-sm font-bold text-brand">{String.fromCharCode(65 + oIdx)}</div>
                                    <SideBySideField label="" value={opt} onChange={v => { const n = [...options]; n[oIdx] = v; setOptions(n); }} rows={2} compact />
                                </div>
                            ))}
                        </div>
                    </fieldset>

                    {/* Correct + Explanation */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                        <div className="space-y-1.5 sm:col-span-1">
                            <label htmlFor="qb-correct" className={LABEL}>Correct</label>
                            <input id="qb-correct" value={correctAnswer} onChange={e => setCorrectAnswer(e.target.value.toUpperCase())}
                                placeholder="A"
                                className="app-field py-4 text-center text-xl font-black text-emerald-800 dark:text-emerald-300" />
                        </div>
                        <div className="sm:col-span-3">
                            <SideBySideField label="Explanation" value={explanation} onChange={setExplanation} rows={4} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)]';
const LABEL = 'mb-1.5 block text-sm font-bold text-foreground';

// ── Sub-component: SideBySideField ───────────────────────────────────────────
function SideBySideField({ label, value, onChange, rows, compact }: {
    label: string; value: string; onChange: (v: string) => void; rows: number; compact?: boolean;
}) {
    return (
        <div className={compact ? '' : 'space-y-1.5'}>
            {label && <p className={LABEL}>{label}</p>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <textarea
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    rows={rows}
                    aria-label={label ? `${label} source` : 'Option source'}
                    placeholder="LaTeX source…"
                    className="app-field resize-none py-3 font-mono text-sm"
                />
                <div
                    className="pointer-events-none select-none overflow-auto rounded-[var(--radius-control)] border border-border-subtle bg-surface-muted p-4 text-sm text-foreground"
                    style={{ minHeight: `${rows * 1.75}rem` }}
                    onContextMenu={e => e.preventDefault()}
                >
                    <MathRenderer content={value || '*(empty)*'} />
                </div>
            </div>
        </div>
    );
}
