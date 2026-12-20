'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Database, UploadCloud, CheckCircle, XCircle, AlertCircle, FileText, Search, Loader2, SplitSquareHorizontal, Edit3, Save, Clock, X, Clipboard, ChevronLeft, Crop } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import TaxonomyCascadeSelector from '@/components/admin/TaxonomyCascadeSelector';
import PageSnipTool from './PageSnipTool';
import SourcePageViewer from './SourcePageViewer';
import QuestionFilterPanel from '@/components/question-browser/QuestionFilterPanel';
import { EMPTY_FILTERS, filtersActive, fromParams, toParams, type Facets, type Filters } from '@/components/question-browser/filters';
import type { SourceBook } from '@/lib/question-source-filter';
import katex from 'katex';
import 'katex/dist/katex.min.css';


function renderLatexBlock(text: string): string {
    try {
        return katex.renderToString(text, {
            throwOnError: false,
            displayMode: false,
            strict: false,
        });
    } catch {
        return text;
    }
}

function LatexInline({ content }: { content: string }) {
    let text = content
        .replace(/\\\(/g, '$')
        .replace(/\\\)/g, '$')
        .replace(/\\\[/g, '$$')
        .replace(/\\\]/g, '$$');
    const parts: { text: string; math: boolean }[] = [];
    const regex = /\$\$(.+?)\$\$|\$(.+?)\$/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push({ text: text.substring(lastIndex, match.index), math: false });
        }
        parts.push({ text: match[1] || match[2] || '', math: true });
        lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
        parts.push({ text: text.substring(lastIndex), math: false });
    }
    // If no math delimiters found, try rendering entire content as inline LaTeX
    if (!parts.some(p => p.math) && /\\[a-zA-Z]|\\\(|\\\[|[\\^_{]/.test(content)) {
        return <span className="leading-relaxed katex-inline-fallback" dangerouslySetInnerHTML={{ __html: renderLatexBlock(text) }} />;
    }
    return (
        <span className="leading-relaxed">
            {parts.map((part, i) =>
                part.math ? (
                    <span key={i} dangerouslySetInnerHTML={{ __html: renderLatexBlock(part.text) }} />
                ) : (
                    <span key={i}>{part.text}</span>
                )
            )}
        </span>
    );
}

// The shared question filters (components/question-browser), applied on the server one page at a time. The status
// is chosen with the tabs; newest first by default, as this page always listed them.
const BANK_DEFAULTS: Filters = { ...EMPTY_FILTERS, status: 'PENDING_REVIEW', sort: 'newest' };
const STATUS_TABS: Array<[string, string, string]> = [
    ['PENDING_REVIEW', 'Pending Review', 'bg-foreground text-background'],
    ['REPORTED', 'Reported', 'bg-foreground text-background'],
    ['DRAFT', 'Drafts', 'bg-foreground text-background'],
    ['APPROVED', 'Approved', 'bg-foreground text-background'],
    ['ALL', 'All Questions', 'bg-foreground text-background'],
];

export default function AdminQuestionBank() {
    const { data: session } = useSession();
    const [questions, setQuestions] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filters, setFilters] = useState<Filters>(BANK_DEFAULTS);
    const [searchText, setSearchText] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);
    const [total, setTotal] = useState(0);
    const [facets, setFacets] = useState<Facets | null>(null);
    const [books, setBooks] = useState<SourceBook[]>([]);
    const [ready, setReady] = useState(false);
    const filterStatus = filters.status;
    const updateFilters = (patch: Partial<Filters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); setSelectedIds([]); };
    const setFilterStatus = (status: string) => updateFilters({ status });
    const [selectedQuestion, setSelectedQuestion] = useState<any | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [editForm, setEditForm] = useState<any>({
        content: '',
        options: ['', '', '', ''],
        correctAnswer: '',
        explanation: '',
        tags: [],
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        subject: '',
        classLevel: '',
        examType: '',
    });
    const [showOriginal, setShowOriginal] = useState(false);
    const [sourceTab, setSourceTab] = useState<'text' | 'pages' | 'image'>('text');
    const [selectedTaxonomyIds, setSelectedTaxonomyIds] = useState<string[]>([]);

    // Cursor position of content/explanation at the moment focus last left
    // them -- by the time "Insert into Question/Solution" is clicked in
    // PageSnipTool, focus has moved away from the textarea, so the browser's
    // own selectionStart/selectionEnd would already read as collapsed at 0.
    const contentRef = useRef<HTMLTextAreaElement | null>(null);
    const explanationRef = useRef<HTMLTextAreaElement | null>(null);
    const optionRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
    // Keyed by field: 'content' | 'explanation' | 'option:0'..'option:3'.
    const lastCursor = useRef<Record<string, [number, number]>>({});

    const trackCursor = (field: string) => (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
        const el = e.currentTarget;
        lastCursor.current[field] = [el.selectionStart, el.selectionEnd];
    };

    // Standard paste semantics: replace the tracked selection (or insert at
    // the tracked cursor if nothing was selected), then restore focus/cursor
    // just past the inserted text.
    const insertAtCursor = (text: string, target: string) => {
        // The correct answer is a short value (an option letter or a number), not
        // free text: a selection replaces it, collapsed to one trimmed line.
        if (target === 'answer') {
            const answer = text.replace(/\s+/g, ' ').trim();
            const letter = answer.match(/^\(?([A-Da-d])\)?[.)]?$/);
            setEditForm((prev: any) => ({ ...prev, correctAnswer: letter ? letter[1].toUpperCase() : answer }));
            return;
        }
        const optionIndex = target.startsWith('option:') ? Number(target.slice(7)) : -1;
        const focusField = () => (optionIndex >= 0 ? optionRefs.current[optionIndex] : target === 'content' ? contentRef.current : explanationRef.current) ?? null;
        // No remembered cursor (the field was never clicked) means append.
        const remembered = lastCursor.current[target];
        const [start, end] = remembered ?? [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER];
        setEditForm((prev: any) => {
            const value: string = (optionIndex >= 0 ? prev.options[optionIndex] : prev[target]) || '';
            // Appending to existing text must not glue the new text onto its last word.
            const piece = !remembered && value && !/\s$/.test(value) ? '\n' + text : text;
            const safeStart = Math.min(start, value.length);
            const safeEnd = Math.min(Math.max(end, safeStart), value.length);
            const nextValue = value.slice(0, safeStart) + piece + value.slice(safeEnd);
            const nextCursor = safeStart + piece.length;
            lastCursor.current[target] = [nextCursor, nextCursor];
            requestAnimationFrame(() => {
                const el = focusField();
                if (el) { el.focus(); el.setSelectionRange(nextCursor, nextCursor); }
            });
            if (optionIndex >= 0) {
                const options = [...prev.options];
                options[optionIndex] = nextValue;
                return { ...prev, options };
            }
            return { ...prev, [target]: nextValue };
        });
    };

    useEffect(() => {
        if (selectedQuestion) {
            setEditForm({
                content: selectedQuestion.content || '',
                options: Array.isArray(selectedQuestion.options) ? [...selectedQuestion.options, '', '', '', ''].slice(0, 4) : ['', '', '', ''],
                correctAnswer: selectedQuestion.correctAnswer || '',
                explanation: selectedQuestion.explanation || '',
                tags: Array.isArray(selectedQuestion.tags) ? selectedQuestion.tags : [],
                type: selectedQuestion.type || 'SINGLE_CHOICE',
                difficulty: selectedQuestion.difficulty || 'MEDIUM',
                subject: selectedQuestion.subject || '',
                classLevel: selectedQuestion.classLevel || selectedQuestion.class || '',
                examType: selectedQuestion.examType || '',
            });
            setSelectedTaxonomyIds(Array.isArray(selectedQuestion.taxonomyTagIds) ? selectedQuestion.taxonomyTagIds : []);
            setIsEditing(false);
        }
    }, [selectedQuestion]);

    const handleSaveEdit = async () => {
        if (!selectedQuestion) return;
        try {
            const res = await fetch(`/api/questions/${selectedQuestion.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    content: editForm.content,
                    options: editForm.options.some((o: string) => o.trim()) ? editForm.options : undefined,
                    correctAnswer: editForm.correctAnswer,
                    explanation: editForm.explanation,
                    tags: editForm.tags,
                    type: editForm.type,
                    difficulty: editForm.difficulty,
                    subject: editForm.subject,
                    'class': editForm.classLevel,
                    examType: editForm.examType,
                    taxonomyTagIds: selectedTaxonomyIds,
                })
            });
            if (!res.ok) throw new Error('Failed to save');
            setIsEditing(false);
            fetchQuestions();
            // Update selected question in view
            setSelectedQuestion({ ...selectedQuestion, ...editForm });
        } catch (error) {
            console.error("Failed to save edit:", error);
            alert("Error saving changes.");
        }
    };

    const fetchQuestions = async () => {
        setIsLoading(true);
        try {
            const params = toParams(filters, page, pageSize, BANK_DEFAULTS);
            window.history.replaceState(null, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
            params.set('paged', '1');
            params.set('facets', '1');
            params.set('status', filters.status);
            params.set('sort', filters.sort);
            const res = await fetch(`/api/questions?${params}`);
            const data = await res.json();
            if (data.questions) {
                setQuestions(data.questions);
                setTotal(data.total ?? data.questions.length);
                setFacets(data.facets ?? null);
            }
        } catch (error) {
            console.error("Failed to fetch questions:", error);
        } finally {
            setIsLoading(false);
        }
    };

    // Filters come from the address (a reload or a shared link keeps them); the book tree for the selectors from the server.
    useEffect(() => {
        const initial = fromParams(new URLSearchParams(window.location.search), BANK_DEFAULTS);
        setFilters(initial.filters);
        setSearchText(initial.filters.q);
        setPage(initial.page);
        setPageSize(initial.pageSize);
        fetch('/api/teacher/question-sources').then((r) => r.json()).then((d) => setBooks(d.books ?? [])).catch(() => {});
        setReady(true);
    }, []);
    useEffect(() => {
        if (ready) fetchQuestions();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, filters, page, pageSize]);
    // Typing in the search box waits for a pause before searching.
    useEffect(() => {
        if (!ready || searchText === filters.q) return;
        const t = setTimeout(() => updateFilters({ q: searchText }), 400);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchText, ready]);

    const handleBulkApprove = async () => {
        if (selectedIds.length === 0) return;
        try {
            await Promise.all(selectedIds.map(id => 
                fetch(`/api/questions/${id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'APPROVED' })
                })
            ));
            setQuestions(prev => prev.filter(q => !selectedIds.includes(q.id)));
            setTotal(t => Math.max(0, t - selectedIds.length));
            setSelectedIds([]);
            setSelectedQuestion(null);
            alert(`Successfully approved ${selectedIds.length} questions.`);
        } catch (error) {
            console.error("Bulk approve failed:", error);
            alert("Errors occurred during bulk approval.");
        }
    };

    // Filtered and paged on the server.
    const filteredQuestions = questions;
    const pages = Math.max(1, Math.ceil(total / pageSize));

    const handleQAAction = async (id: string, action: 'APPROVE' | 'REJECT' | 'DELETE') => {
        try {
            if (action === 'DELETE') {
                await fetch(`/api/questions/${id}`, { method: 'DELETE' });
                setQuestions(prev => prev.filter(q => q.id !== id));
            } else {
                const newStatus = action === 'APPROVE' ? 'APPROVED' : 'REPORTED';
                await fetch(`/api/questions/${id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: newStatus, reportedIssues: action === 'REJECT' ? 'Rejected by Admin QA' : null })
                });
                
                // Instant update for smooth UX
                if ((filterStatus === 'PENDING_REVIEW' || filterStatus === 'REPORTED' || filterStatus === 'DRAFT') && newStatus === 'APPROVED') {
                    setQuestions(prev => prev.filter(q => q.id !== id));
                    setTotal(t => Math.max(0, t - 1));
                } else {
                    fetchQuestions();
                }
            }
            setSelectedQuestion(null);
        } catch (error) {
            console.error("Failed QA action:", error);
            alert("Error applying QA action.");
        }
    };


    const StatusBadge = ({ status }: { status: string }) => {
        switch (status) {
            case 'PENDING_REVIEW': return <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit dark:text-amber-400 dark:bg-amber-500/10"><Clock className="w-3 h-3" /> Review Pending</span>;
            case 'APPROVED': return <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit dark:text-emerald-400 dark:bg-emerald-500/10"><CheckCircle className="w-3 h-3" /> Approved DB</span>;
            case 'REPORTED': return <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit dark:text-red-400 dark:bg-red-500/10"><AlertCircle className="w-3 h-3" /> Requires Edits</span>;
            default: return <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-xs font-bold dark:bg-white/5 dark:text-slate-300">{status}</span>;
        }
    };

    const Clock = ({ className }: { className?: string }) => (
        <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
    )

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col py-10 dark:bg-background">
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div className="space-y-2">
                        <Link 
                            href={session?.user && (session.user as any).role === 'TEACHER' ? "/teacher/dashboard" : "/admin/dashboard"} 
                            className="text-sm font-black text-indigo-600 hover:text-indigo-500 flex items-center gap-1 dark:text-brand hover:dark:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                        >
                            <ChevronLeft className="w-4 h-4" /> Back to Dashboard
                        </Link>
                        <h1 className="font-display text-3xl font-semibold text-foreground">Content QA Studio</h1>
                        <p className="text-muted-ink">Centralized Quality Assurance and dataset orchestration for {session?.user && (session.user as any).role === 'TEACHER' ? 'Teachers' : 'Admins'}.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Link
                            href="/admin/question-bank/books"
                            className="app-secondary"
                        >
                            <Database className="w-5 h-5" aria-hidden="true" /> Book Library
                        </Link>
                        <Link
                            href="/admin/question-bank/bulk-import"
                            className="app-primary"
                        >
                            <SplitSquareHorizontal className="w-5 h-5" aria-hidden="true" /> Bulk Extraction Studio
                        </Link>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden animate-in fade-in duration-300 dark:bg-surface dark:border-white/10 motion-reduce:animate-none">
                    {/* Filters */}
                        <div className="p-6 border-b border-gray-100 flex flex-wrap gap-4 items-center bg-gray-50 dark:border-white/10 dark:bg-surface-muted">
                            <h2 className="font-display text-xl font-bold text-gray-900 flex items-center gap-2 mr-4 dark:text-white"><Database className="w-5 h-5 text-indigo-600 dark:text-brand" /> Question Ledger</h2>

                            <div className="flex flex-wrap rounded-lg overflow-hidden border border-gray-300 shadow-sm dark:border-white/10">
                                {STATUS_TABS.map(([value, label, on], i) => (
                                    <button
                                        key={value}
                                        onClick={() => setFilterStatus(value)}
                                        aria-pressed={filterStatus === value}
                                        className={`px-4 py-2 text-sm font-bold ${i > 0 ? 'border-l border-gray-300 dark:border-white/10' : ''} ${filterStatus === value ? on : 'bg-white dark:bg-surface text-gray-600 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-white/5'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            {filterStatus === 'PENDING_REVIEW' && selectedIds.length > 0 && (
                                <button 
                                    onClick={handleBulkApprove}
                                    className="ml-auto bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-black text-sm transition shadow-lg animate-in zoom-in motion-reduce:animate-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                >
                                    Bulk Approve ({selectedIds.length})
                                </button>
                            )}
                        </div>

                        <div className="space-y-4 border-b border-gray-100 p-6 dark:border-white/10">
                            <label className="relative block">
                                <span className="sr-only">Search the question text</span>
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="qb-search"
                                    type="search"
                                    value={searchText}
                                    onChange={(e) => setSearchText(e.target.value)}
                                    placeholder="Search the question text or paste a question id"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-surface dark:text-white"
                                />
                            </label>
                            <QuestionFilterPanel
                                layout="bar"
                                filters={filters}
                                onChange={updateFilters}
                                onReset={() => { setFilters({ ...BANK_DEFAULTS, status: filters.status }); setSearchText(''); setPage(1); }}
                                active={filtersActive({ ...filters, q: searchText }, BANK_DEFAULTS)}
                                books={books}
                                facets={facets}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                                <p data-testid="qb-count" className="font-bold text-slate-600 dark:text-slate-300">
                                    {isLoading ? 'Loading…' : total === 0 ? 'No questions match' : `${((page - 1) * pageSize + 1).toLocaleString('en-IN')} to ${Math.min(page * pageSize, total).toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')} questions`}
                                </p>
                                <div className="flex items-center gap-2">
                                    <select id="qb-sort" aria-label="Order" value={filters.sort} onChange={(e) => updateFilters({ sort: e.target.value as Filters['sort'] })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-white/10 dark:bg-surface dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                                        <option value="newest">Newest first</option>
                                        <option value="book">Book order</option>
                                    </select>
                                    <select id="qb-page-size" aria-label="Per page" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-white/10 dark:bg-surface dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                                        {[25, 50, 100].map((n) => <option key={n} value={n}>{n} a page</option>)}
                                    </select>
                                    <button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage((n) => n - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold disabled:opacity-40 dark:border-white/10 dark:bg-surface dark:text-slate-200">Previous</button>
                                    <span className="font-bold tabular-nums text-slate-600 dark:text-slate-300">{page} / {pages}</span>
                                    <button type="button" disabled={page >= pages || isLoading} onClick={() => setPage((n) => n + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold disabled:opacity-40 dark:border-white/10 dark:bg-surface dark:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">Next</button>
                                </div>
                            </div>
                        </div>

                        {/* List */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-gray-200 min-h-[600px]">
                            {/* Left Pane: Table/List */}
                            <div className="lg:col-span-1 border-r border-gray-200 overflow-y-auto max-h-[600px] bg-gray-50/50 relative dark:border-white/10 dark:bg-surface-muted">
                                {isLoading ? (
                                    <div className="p-12 text-center text-gray-500 animate-pulse dark:text-slate-400 motion-reduce:animate-none">Scanning Ledger...</div>
                                ) : filteredQuestions.length === 0 ? (
                                    <div className="p-12 text-center flex flex-col items-center justify-center h-full">
                                        <CheckCircle className="w-12 h-12 text-emerald-300 mb-4" />
                                        <h3 className="font-display text-lg font-bold text-gray-500 mb-2 dark:text-slate-400">QA Queue Clear!</h3>
                                        <p className="text-sm text-gray-400 dark:text-slate-500">No questions match this status and these filters.</p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-100">
                                        <div className="p-3 bg-indigo-50/50 border-b flex items-center gap-3 dark:bg-brand/10 border-border-subtle">
                                            <input 
                                                type="checkbox" 
                                                checked={selectedIds.length === filteredQuestions.length && filteredQuestions.length > 0}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedIds(filteredQuestions.map(q => q.id));
                                                    else setSelectedIds([]);
                                                }}
                                                className="w-4 h-4 accent-indigo-600"
                                            />
                                            <span className="text-xs font-black text-indigo-900">Select all on this page</span>
                                        </div>
                                        {filteredQuestions.map((q) => (
                                            <div
                                                key={q.id}
                                                className={`p-4 cursor-pointer transition flex gap-3 ${selectedQuestion?.id === q.id ? 'bg-indigo-50 dark:bg-brand/10 border-l-4 border-indigo-600 dark:border-brand' : 'hover:bg-white dark:hover:bg-white/5 border-l-4 border-transparent'}`}
                                            >
                                                <input 
                                                    type="checkbox"
                                                    checked={selectedIds.includes(q.id)}
                                                    onChange={(e) => {
                                                        e.stopPropagation();
                                                        if (e.target.checked) setSelectedIds(prev => [...prev, q.id]);
                                                        else setSelectedIds(prev => prev.filter(id => id !== q.id));
                                                    }}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="w-4 h-4 mt-1 accent-indigo-600"
                                                />
                                                <div className="flex-1" onClick={() => setSelectedQuestion(q)}>
                                                    <div className="flex justify-between items-start mb-2">
                                                        <StatusBadge status={q.status} />
                                                        <span className="text-xs text-gray-400 font-mono dark:text-slate-500">#{q.id.substring(q.id.length - 6)}</span>
                                                    </div>
                                                    <div className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-white">
                                                        <LatexInline content={q.content} />
                                                    </div>
                                                    <div className="mt-3 flex gap-2 text-xs font-medium text-gray-500 dark:text-slate-400">
                                                        <span className="bg-white border px-2 py-1 rounded dark:bg-surface border-border-subtle">{q.class}</span>
                                                        <span className="bg-white border px-2 py-1 rounded truncate dark:bg-surface border-border-subtle">{q.topic}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Right Pane: Detailed QA View */}
                            <div className="lg:col-span-2 bg-white relative dark:bg-surface">
                                {selectedQuestion ? (
                                    <div className="p-8 h-full flex flex-col">
                                        <div className="flex justify-between items-start mb-6 border-b pb-6 border-border-subtle">
                                            <div>
                                                <h3 className="font-display text-2xl font-bold text-gray-900 mb-2 border-l-4 border-indigo-600 pl-3 dark:text-white">Content Review</h3>
                                                <p className="text-sm text-gray-500 dark:text-slate-400">
                                                    Authored by: <span className="font-bold text-gray-900 dark:text-white">{selectedQuestion.createdBy?.firstName} {selectedQuestion.createdBy?.lastName}</span>
                                                </p>
                                            </div>
                                            <div className="flex gap-2">
                                                {!isEditing ? (
                                                    <>
                                                        <button onClick={() => setIsEditing(true)} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-4 py-2 rounded-lg font-bold text-sm transition flex items-center gap-2 dark:text-brand dark:bg-brand/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                                            <Edit3 className="w-4 h-4" /> Edit Question
                                                        </button>
                                                        <button onClick={() => handleQAAction(selectedQuestion.id, 'APPROVE')} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-bold text-sm transition shadow flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                                            <CheckCircle className="w-4 h-4" /> Approve
                                                        </button>
                                                        <button onClick={() => setFilterStatus('ALL')} className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-4 py-2 rounded-lg font-bold text-sm transition flex items-center gap-2 dark:text-amber-400 dark:bg-amber-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                                            Reject/Report
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button onClick={handleSaveEdit} className="app-primary min-h-10">
                                                            <Save className="w-4 h-4" /> Save Changes
                                                        </button>
                                                        <button onClick={() => setIsEditing(false)} className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-bold text-sm transition flex items-center gap-2 dark:bg-white/5 dark:text-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                                            Cancel
                                                        </button>
                                                    </>
                                                )}
                                                <button 
                                                    onClick={() => setShowOriginal(!showOriginal)}
                                                    className={`px-4 py-2 rounded-lg font-bold text-sm transition flex items-center gap-2 ${showOriginal ? 'bg-foreground text-background' : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-white/10'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}
                                                >
                                                    <Search className="w-4 h-4" /> {showOriginal ? 'Hide Source' : 'Compare Source'}
                                                </button>
                                            </div>
                                        </div>

                                        {isEditing ? (
                                            <div className="flex-1 flex flex-col gap-4 overflow-y-auto min-h-0">
                                            <div className="flex gap-6">
                                                {/* Edit Form (Left) */}
                                                <div className="w-1/2 overflow-y-auto pr-2 space-y-6 pb-20 custom-scrollbar">
                                                    <div>
                                                        <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Problem Statement (LaTeX)</label>
                                                        <textarea
                                                            ref={contentRef}
                                                            value={editForm.content}
                                                            onChange={e => setEditForm({...editForm, content: e.target.value})}
                                                            onSelect={trackCursor('content')}
                                                            onBlur={trackCursor('content')}
                                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted"
                                                            rows={6}
                                                        />
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        {editForm.options.map((opt: string, idx: number) => {
                                                            const letter = String.fromCharCode(65 + idx);
                                                            const isCorrect = editForm.correctAnswer.toUpperCase().includes(letter);
                                                            return (
                                                                <div key={idx}>
                                                                    <div className="flex items-center justify-between mb-2">
                                                                        <div className="flex items-center gap-2">
                                                                            <input 
                                                                                type="radio"
                                                                                checked={isCorrect}
                                                                                onChange={() => setEditForm({...editForm, correctAnswer: letter})}
                                                                                className="w-3 h-3 accent-emerald-500 cursor-pointer"
                                                                            />
                                                                            <label className={`text-xs font-black ${isCorrect ? 'text-emerald-500' : 'text-indigo-400'}`}>Option {letter}</label>
                                                                        </div>
                                                                        {isCorrect && <span className="text-xs text-emerald-500 font-black tracking-tighter">âœ“ Correct</span>}
                                                                    </div>
                                                                    <textarea 
                                                                        ref={el => { optionRefs.current[idx] = el; }}
                                                                        onSelect={trackCursor(`option:${idx}`)}
                                                                        onBlur={trackCursor(`option:${idx}`)}
                                                                        value={opt}
                                                                        onChange={e => {
                                                                            const newOpts = [...editForm.options];
                                                                            newOpts[idx] = e.target.value;
                                                                            setEditForm({...editForm, options: newOpts});
                                                                        }}
                                                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted"
                                                                        rows={2}
                                                                    />
                                                                </div>
                                                            );
                                                        })}
                                                    </div>

                                                    <div className="grid grid-cols-1 gap-4">
                                                        <div>
                                                            <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Academic Tags</label>
                                                            <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl min-h-[46px] dark:border-white/10 dark:bg-surface-muted">
                                                                {editForm.tags.map((tag: string, tidx: number) => (
                                                                    <span key={tidx} className="border border-border-subtle bg-surface-muted text-foreground px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 group">
                                                                        {tag}
                                                                        <X 
                                                                            className="w-3 h-3 cursor-pointer hover:text-red-300 transition-colors" 
                                                                            onClick={() => {
                                                                                const newTags = [...editForm.tags];
                                                                                newTags.splice(tidx, 1);
                                                                                setEditForm({...editForm, tags: newTags});
                                                                            }}
                                                                        />
                                                                    </span>
                                                                ))}
                                                                <input 
                                                                    className="bg-transparent border-none outline-none text-sm text-gray-600 flex-1 min-w-[100px] dark:text-slate-400"
                                                                    placeholder="+ add tag..."
                                                                    onChange={e => {
                                                                        const val = e.target.value;
                                                                        if (val.includes(',')) {
                                                                            const parts = val.split(',');
                                                                            const newTag = parts[0].trim();
                                                                            if (newTag && !editForm.tags.includes(newTag)) {
                                                                                setEditForm({...editForm, tags: [...editForm.tags, newTag]});
                                                                                (e.target as HTMLInputElement).value = parts.slice(1).join(',');
                                                                            }
                                                                        }
                                                                    }}
                                                                    onKeyDown={e => {
                                                                        const val = (e.target as HTMLInputElement).value.trim();
                                                                        if (e.key === 'Enter' && val) {
                                                                            e.preventDefault();
                                                                            if (!editForm.tags.includes(val)) {
                                                                                setEditForm({...editForm, tags: [...editForm.tags, val]});
                                                                            }
                                                                            (e.target as HTMLInputElement).value = '';
                                                                        }
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <details className="bg-gray-50 border border-gray-200 rounded-xl group dark:border-white/10 dark:bg-surface-muted">
                                                        <summary className="cursor-pointer text-xs font-black text-indigo-600 p-3 hover:bg-gray-100 rounded-xl transition flex items-center gap-2 select-none dark:text-brand hover:dark:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                                                            <svg aria-hidden="true" className={`w-3 h-3 transition-transform group-open:rotate-90`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                                            Taxonomy Tags (optional)
                                                        </summary>
                                                        <div className="p-3 border-t border-gray-200 dark:border-white/10">
                                                            <TaxonomyCascadeSelector 
                                                                selectedIds={selectedTaxonomyIds} 
                                                                onSelectMultiple={setSelectedTaxonomyIds}
                                                            />
                                                        </div>
                                                    </details>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Type</label>
                                                            <select value={editForm.type} onChange={e => setEditForm({...editForm, type: e.target.value})} className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted">
                                                                <option value="SINGLE_CHOICE">Single Choice</option>
                                                                <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                                                                <option value="INTEGER">Integer</option>
                                                                <option value="TRUE_FALSE">True/False</option>
                                                                <option value="SUBJECTIVE">Subjective</option>
                                                                <option value="FILL_IN_BLANKS">Fill in Blanks</option>
                                                                <option value="ASSERTION_REASONING">Assertion-Reasoning</option>
                                                                <option value="CASE_STUDY">Case Study</option>
                                                                <option value="VERY_SHORT_ANSWER">Very Short Answer</option>
                                                                <option value="SHORT_ANSWER">Short Answer</option>
                                                                <option value="LONG_ANSWER">Long Answer</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Difficulty</label>
                                                            <select value={editForm.difficulty} onChange={e => setEditForm({...editForm, difficulty: e.target.value})} className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted">
                                                                <option value="EASY">Easy</option>
                                                                <option value="MEDIUM">Medium</option>
                                                                <option value="HARD">Hard</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Subject</label>
                                                            <input type="text" value={editForm.subject} onChange={e => setEditForm({...editForm, subject: e.target.value})} placeholder="e.g. Mathematics" className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted"/>
                                                        </div>
                                                        <div>
                                                            <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Class</label>
                                                            <input type="text" value={editForm.classLevel} onChange={e => setEditForm({...editForm, classLevel: e.target.value})} placeholder="e.g. Class 12" className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted"/>
                                                        </div>
                                                        <div>
                                                            <label className="text-xs font-black text-gray-400 block mb-2 dark:text-slate-500">Exam Type</label>
                                                            <input type="text" value={editForm.examType} onChange={e => setEditForm({...editForm, examType: e.target.value})} placeholder="e.g. JEE Main" className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted"/>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <div className="flex items-center justify-between mb-2">
                                                            <label className="text-xs font-black text-blue-600 block dark:text-blue-400">Solution / Explanation</label>
                                                            <button 
                                                                type="button"
                                                                onClick={async () => {
                                                                    try {
                                                                        const text = await navigator.clipboard.readText();
                                                                        setEditForm({...editForm, explanation: text});
                                                                    } catch {}
                                                                }}
                                                                className="flex items-center gap-1 text-gray-400 hover:text-indigo-600 text-xs font-black transition dark:text-slate-500 hover:dark:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80"
                                                            >
                                                                <Clipboard className="w-3 h-3" /> Quick Paste
                                                            </button>
                                                        </div>
                                                        <textarea
                                                            ref={explanationRef}
                                                            value={editForm.explanation}
                                                            onChange={e => setEditForm({...editForm, explanation: e.target.value})}
                                                            onSelect={trackCursor('explanation')}
                                                            onBlur={trackCursor('explanation')}
                                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none transition dark:border-white/10 dark:bg-surface-muted"
                                                            rows={4}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Live Preview (Right) */}
                                                <div className="w-1/2 bg-gray-50 rounded-2xl p-6 border border-gray-200 shadow-inner overflow-y-auto relative dark:border-white/10 dark:bg-surface-muted">
                                                    <div className="absolute top-4 right-4 bg-foreground text-background text-xs font-black px-2 py-1 rounded">
                                                        Live Preview
                                                    </div>
                                                    <div className="prose max-w-none text-gray-900 text-lg leading-relaxed mb-6 dark:text-white">
                                                        <MathRenderer content={editForm.content || '*(Start typing to see preview)*'} />
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-3">
                                                        {editForm.options.map((opt: string, idx: number) => (
                                                            <div key={idx} className={`p-3 rounded-lg border flex items-center gap-3 ${editForm.correctAnswer.toUpperCase().includes(String.fromCharCode(65 + idx)) ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-gray-200'}`}>
                                                                <span className="font-bold text-indigo-600 dark:text-brand">{String.fromCharCode(65 + idx)}.</span>
                                                                <MathRenderer content={opt || 'None'} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                    {editForm.explanation && (
                                                        <div className="mt-6 p-4 bg-blue-50 border border-blue-100 rounded-xl dark:bg-blue-500/10">
                                                            <h4 className="font-display text-xs font-black text-blue-600 mb-2 dark:text-blue-400">Solution Preview</h4>
                                                            <MathRenderer content={editForm.explanation} />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {showOriginal && (
                                                <div className="border-t pt-4 border-border-subtle">
                                                    <div className="mb-3 flex gap-2">
                                                        <button type="button" onClick={() => setSourceTab('text')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${sourceTab === 'text' ? 'bg-foreground text-background' : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-white/10'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}>
                                                            Text
                                                        </button>
                                                        <button type="button" onClick={() => setSourceTab('pages')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${sourceTab === 'pages' ? 'bg-foreground text-background' : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-white/10'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}>
                                                            Source pages (select &amp; paste)
                                                        </button>
                                                        <button type="button" onClick={() => setSourceTab('image')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${sourceTab === 'image' ? 'bg-foreground text-background' : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-slate-400 hover:bg-gray-200 dark:hover:bg-white/10'} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80`}>
                                                            <Crop className="w-3.5 h-3.5" /> Page image (snip)
                                                        </button>
                                                    </div>
                                                    {selectedQuestion.bookId && (
                                                        <a href={`/admin/question-bank/books/${selectedQuestion.bookId}/read?question=${selectedQuestion.id}`} target="_blank" rel="noreferrer" data-testid="open-side-by-side" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">Open side by side with the book ↗</a>
                                                    )}
                                                    {sourceTab === 'pages' ? (
                                                        selectedQuestion.bookId ? (
                                                            <SourcePageViewer
                                                                bookId={selectedQuestion.bookId}
                                                                initialPage={selectedQuestion.sourcePageStart}
                                                                height={460}
                                                                insertTargets={[
                                                                    { id: 'content', label: 'Question' },
                                                                    ...[0, 1, 2, 3].map(i => ({ id: `option:${i}`, label: `Option ${String.fromCharCode(65 + i)}` })),
                                                                    { id: 'answer', label: 'Answer' },
                                                                    { id: 'explanation', label: 'Solution' },
                                                                ]}
                                                                onInsert={insertAtCursor}
                                                            />
                                                        ) : (
                                                            <p className="text-xs text-gray-400 dark:text-slate-500">This question has no source book to show pages from.</p>
                                                        )
                                                    ) : sourceTab === 'text' ? (
                                                        <div className="rounded-xl bg-slate-900 p-4 text-xs font-mono text-slate-300 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                                                            {selectedQuestion.originalRawText || 'No raw source text available for this question.'}
                                                        </div>
                                                    ) : selectedQuestion.bookId ? (
                                                        <PageSnipTool
                                                            bookId={selectedQuestion.bookId}
                                                            initialPage={selectedQuestion.sourcePageStart}
                                                            onInsert={insertAtCursor}
                                                        />
                                                    ) : (
                                                        <p className="text-xs text-gray-400 dark:text-slate-500">This question has no source book page to snip from.</p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        ) : (
                                            <div className={`flex-1 flex gap-6 overflow-hidden min-h-0 ${showOriginal ? 'flex-row' : 'flex-col'}`}>
                                                {showOriginal && (
                                                    <div className="w-1/2 bg-slate-900 rounded-xl p-6 border border-slate-700 overflow-y-auto shadow-inner group">
                                                        <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
                                                            <h4 className="font-display text-xs font-black text-indigo-400">Raw Source Extraction</h4>
                                                            <span className="text-xs text-muted-ink">Source: {selectedQuestion.sourceUrl?.substring(0, 30) || 'Unknown'}...</span>
                                                        </div>
                                                        <div className="text-xs font-mono text-slate-300 leading-relaxed whitespace-pre-wrap">
                                                            {selectedQuestion.originalRawText || 'No raw source text available for this question.'}
                                                        </div>
                                                    </div>
                                                )}
                                                
                                                <div className={`${showOriginal ? 'w-1/2' : 'w-full'} bg-gray-50 rounded-xl p-8 border border-gray-200 shadow-inner overflow-y-auto relative select-none`} onContextMenu={(e) => e.preventDefault()}>
                                                    <div className="absolute top-4 right-4 bg-gray-800 text-gray-400 text-xs font-bold px-2 py-1 rounded dark:text-slate-500">
                                                        Protected Canvas
                                                    </div>

                                                    <div className="flex flex-wrap gap-2 mb-6">
                                                        {selectedQuestion.type && <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-1 rounded dark:text-brand dark:bg-brand/15">{selectedQuestion.type.replace(/_/g, ' ')}</span>}
                                                        {selectedQuestion.difficulty && <span className={`text-xs font-bold px-2 py-1 rounded ${selectedQuestion.difficulty === 'EASY' ? 'bg-emerald-100 text-emerald-700' : selectedQuestion.difficulty === 'HARD' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{selectedQuestion.difficulty}</span>}
                                                        {selectedQuestion.subject && <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded dark:text-blue-400 dark:bg-blue-500/10">{selectedQuestion.subject}</span>}
                                                        {selectedQuestion.class && <span className="bg-purple-100 text-purple-700 text-xs font-bold px-2 py-1 rounded">{selectedQuestion.class}</span>}
                                                        {selectedQuestion.examType && <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2 py-1 rounded dark:text-rose-400 dark:bg-rose-500/10">{selectedQuestion.examType}</span>}
                                                    </div>

                                                    <div className="prose max-w-none text-gray-900 text-lg leading-relaxed mb-8 dark:text-white">
                                                        <MathRenderer content={selectedQuestion.content} />
                                                    </div>

                                                    {selectedQuestion.options && Array.isArray(selectedQuestion.options) && (
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8 bg-white p-6 rounded-xl border border-gray-200 dark:bg-surface dark:border-white/10">
                                                            <h4 className="font-display text-sm font-bold text-gray-900 col-span-full mb-2 dark:text-white">Options Provided</h4>
                                                            {selectedQuestion.options.map((opt: string, idx: number) => {
                                                                const letter = String.fromCharCode(65 + idx);
                                                                const isCorrect = selectedQuestion.correctAnswer === letter || selectedQuestion.correctAnswer === opt;
                                                                return opt && (
                                                                    <div key={idx} className={`p-4 rounded-xl border-2 flex items-center gap-4 transition duration-300 ${isCorrect ? 'border-emerald-500 bg-emerald-50 shadow-md transform scale-[1.02]' : 'border-gray-100 bg-gray-50'}`}>
                                                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${isCorrect ? 'bg-emerald-600 text-white' : 'bg-white border-2 border-gray-300 text-gray-500'}`}>
                                                                            {letter}
                                                                        </div>
                                                                        <div className={`flex-1 overflow-x-auto text-sm ${isCorrect ? 'font-bold text-emerald-900' : ''}`}>
                                                                            <MathRenderer content={opt} />
                                                                        </div>
                                                                        {isCorrect && <CheckCircle className="w-5 h-5 text-emerald-500" />}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}

                                                    {selectedQuestion.correctAnswer && (!selectedQuestion.options || !Array.isArray(selectedQuestion.options)) && (
                                                        <div className="mt-8 bg-emerald-50 p-6 rounded-xl border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20">
                                                            <h4 className="font-display text-sm font-bold text-emerald-900 mb-2">Correct Value</h4>
                                                            <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{selectedQuestion.correctAnswer}</div>
                                                        </div>
                                                    )}

                                                    {selectedQuestion.explanation && (
                                                        <div className="mt-8 bg-blue-50 p-6 rounded-xl border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20">
                                                            <h4 className="font-display text-sm font-bold text-blue-900 mb-4 flex items-center gap-2">
                                                                <FileText className="w-4 h-4" /> Attached Solution
                                                            </h4>
                                                            <div className="text-sm text-blue-900">
                                                                <MathRenderer content={selectedQuestion.explanation} />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        <div className="mt-6 border-t pt-4 flex justify-end border-border-subtle">
                                            <button onClick={() => handleQAAction(selectedQuestion.id, 'DELETE')} className="text-red-500 hover:text-red-700 text-sm font-bold flex items-center gap-1 transition hover:dark:text-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                                                Delete Question Permanently
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-gray-400 p-12 text-center dark:text-slate-500">
                                        <Search className="w-16 h-16 mb-4 text-gray-200" />
                                        <h3 className="font-display text-xl font-bold text-gray-500 mb-2 dark:text-slate-400">Select a Question</h3>
                                        <p>Click on any question from the ledger to perform detailed LaTeX review and QA actions.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                </div>
            </div>
        </div>
    );
}


