'use client';

import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Send, Loader2, Sparkles, RefreshCw } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import { toast } from 'react-hot-toast';

export default function TeacherQueriesInbox() {
    const [queries, setQueries] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchQueries = async () => {
            try {
                const res = await fetch('/api/teacher/queries');
                const data = await res.json();
                if (data.success) {
                    setQueries(data.queries);
                }
            } catch (err) {
                console.error("Failed to fetch queries", err);
            } finally {
                setLoading(false);
            }
        };
        fetchQueries();
    }, []);

    const [activeQuery, setActiveQuery] = useState<any>(null);
    const [replyText, setReplyText] = useState('');
    const [sendingReply, setSendingReply] = useState(false);
    // Whether the reply being written started from the AI draft (recorded on the reply).
    const [usedDraft, setUsedDraft] = useState(false);
    const [drafting, setDrafting] = useState(false);

    const updateQuery = (id: string, patch: Record<string, unknown>) => {
        setQueries((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));
        setActiveQuery((prev: any) => (prev?.id === id ? { ...prev, ...patch } : prev));
    };

    const redraft = async (id: string) => {
        setDrafting(true);
        try {
            const res = await fetch(`/api/teacher/queries/${id}/draft`, { method: 'POST' });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) { toast.error(data.error || 'Could not write a draft.'); return; }
            updateQuery(id, data);
            toast.success('New draft ready. Check it before sending.');
        } finally {
            setDrafting(false);
        }
    };
    const threadRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (threadRef.current) {
            threadRef.current.scrollTop = threadRef.current.scrollHeight;
        }
    }, [activeQuery?.replies?.length]);

    const handleResolve = async (id: string) => {
        try {
            const res = await fetch('/api/teacher/queries', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ queryId: id, status: 'RESOLVED' })
            });
            const data = await res.json();
            if (data.success) {
                setQueries(queries.map(q => q.id === id ? { ...q, status: 'RESOLVED' } : q));
                toast.success("Query marked as Resolved");
                setActiveQuery((prev: any) => prev?.id === id ? { ...prev, status: 'RESOLVED' } : prev);
            } else { toast.error(data.error); }
        } catch { toast.error("Network error"); }
    };

    const handleSendReply = async () => {
        if (!replyText.trim() || !activeQuery) return;
        setSendingReply(true);
        try {
            const res = await fetch(`/api/teacher/queries/${activeQuery.id}/reply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content: replyText, fromAiDraft: usedDraft }),
            });
            const data = await res.json();
            if (data.success) {
                setReplyText('');
                setUsedDraft(false);
                setQueries(queries.map(q => 
                    q.id === activeQuery.id 
                        ? { ...q, replies: [...(q.replies || []), data.reply], status: 'RESOLVED' }
                        : q
                ));
                setActiveQuery((prev: any) => 
                    prev?.id === activeQuery.id 
                        ? { ...prev, replies: [...(prev.replies || []), data.reply], status: 'RESOLVED' }
                        : prev
                );
                toast.success("Reply sent to student");
            } else { toast.error(data.error || "Failed to send reply"); }
        } catch { toast.error("Network error"); } finally {
            setSendingReply(false);
        }
    };

    if (loading) {
        return (
            <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8" aria-busy="true" aria-label="Loading queries">
                <div className="mb-6 h-10 w-64 rounded-xl bg-surface-muted motion-safe:animate-pulse" />
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className={`${PANEL} h-96 motion-safe:animate-pulse`} />
                    <div className={`${PANEL} h-96 motion-safe:animate-pulse lg:col-span-2`} />
                </div>
            </div>
        );
    }

    const openCount = queries.filter(q => q.status === 'OPEN').length;
    const nameOf = (student: any) => student?.firstName ? `${student.firstName} ${student.lastName || ''}` : student?.email || 'Unknown';

    return (
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="font-display text-3xl font-semibold text-foreground">Query Inbox</h1>
                    <p className="mt-1 text-muted-ink">Resolve escalated doubts from your students.</p>
                </div>
                <p className={`rounded-full px-4 py-1.5 text-sm font-bold tabular-nums ${openCount ? 'bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200' : 'bg-surface-muted text-muted-ink'}`}>{openCount} Open</p>
            </header>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <section aria-label="Queries" className="lg:col-span-1">
                    {queries.length === 0 ? (
                        <div className="dashboard-empty font-bold">No queries yet</div>
                    ) : (
                        <ul className={`${PANEL} max-h-[42rem] space-y-1 overflow-y-auto p-2`}>
                            {queries.map(q => {
                                const current = activeQuery?.id === q.id;
                                return (
                                    <li key={q.id}>
                                        <button
                                            type="button"
                                            aria-current={current}
                                            onClick={() => { setActiveQuery(q); setReplyText(''); setUsedDraft(false); }}
                                            className={`w-full rounded-2xl p-4 text-left transition-colors duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${current ? 'bg-foreground text-background' : 'text-foreground hover:bg-surface-muted active:bg-border-subtle'}`}
                                        >
                                            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                                                <span className={`rounded-full px-2 font-bold ${q.status === 'OPEN' ? 'bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200' : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200'}`}>{q.status === 'OPEN' ? 'Open' : 'Resolved'}</span>
                                                <span className={current ? 'opacity-80' : 'text-muted-ink'}>{new Date(q.createdAt).toLocaleDateString()}</span>
                                            </div>
                                            <h3 className="font-bold">{nameOf(q.student)}</h3>
                                            <p className={`text-sm ${current ? 'opacity-80' : 'text-muted-ink'}`}>{q.replies?.length || 0} replies</p>
                                            <p className={`mt-1 line-clamp-2 text-sm ${current ? 'opacity-90' : 'text-muted-ink'}`}>{q.content}</p>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <section aria-label="Conversation" className="lg:col-span-2">
                    {activeQuery ? (
                        <div key={activeQuery.id} className={`${PANEL} flex flex-col`}>
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle p-5">
                                <div>
                                    <h2 className="font-display text-2xl font-semibold text-foreground">{nameOf(activeQuery.student)}</h2>
                                    <p className="text-sm text-muted-ink">{activeQuery.question ? (activeQuery.question.paperExam && activeQuery.question.paperYear ? `${activeQuery.question.paperExam} ${activeQuery.question.paperYear}` : activeQuery.question.topic || 'Question') : 'General doubt'}</p>
                                </div>
                                {activeQuery.status === 'OPEN' && (
                                    <button type="button" onClick={() => handleResolve(activeQuery.id)} className="app-secondary">
                                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Resolve
                                    </button>
                                )}
                            </div>

                            <div ref={threadRef} className="max-h-[30rem] min-h-[14rem] flex-1 space-y-5 overflow-y-auto bg-background p-5">
                                <div className="flex max-w-2xl items-start gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted font-bold text-foreground" aria-hidden>
                                        {(activeQuery.student?.firstName || activeQuery.student?.email || '?').charAt(0)}
                                    </div>
                                    <div className="rounded-3xl rounded-tl-md border border-border-subtle bg-surface p-5">
                                        {activeQuery.question && (
                                            <div className="mb-4 rounded-2xl bg-surface-muted p-4 text-sm text-foreground">
                                                <p className="mb-1 text-sm font-bold text-muted-ink">The question</p>
                                                <MathRenderer content={activeQuery.question.content} />
                                                {activeQuery.question.correctAnswer && <p className="mt-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">Printed answer: {activeQuery.question.correctAnswer}</p>}
                                            </div>
                                        )}
                                        <p className="whitespace-pre-wrap font-medium leading-relaxed text-foreground">{activeQuery.content}</p>
                                        {activeQuery.imageUrl && (
                                            <a href={activeQuery.imageUrl} target="_blank" rel="noreferrer" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={activeQuery.imageUrl} alt="The student's photo" className="mt-3 max-h-72 rounded-xl border border-border-subtle" />
                                            </a>
                                        )}
                                        <span className="mt-3 block text-sm text-muted-ink">{new Date(activeQuery.createdAt).toLocaleString()}</span>
                                    </div>
                                </div>

                                {(activeQuery.replies || []).map((reply: any) => {
                                    const fromTeacher = reply.sender?.role === 'TEACHER';
                                    return (
                                        <div key={reply.id} className={`flex max-w-2xl items-start gap-3 ${fromTeacher ? 'ml-auto flex-row-reverse' : ''}`}>
                                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold ${fromTeacher ? 'bg-foreground text-background' : 'bg-surface-muted text-foreground'}`} aria-hidden>
                                                {(reply.sender?.firstName || '?').charAt(0)}
                                            </div>
                                            <div className={`rounded-3xl border p-5 ${fromTeacher ? 'rounded-tr-md border-brand/25 bg-brand/10' : 'rounded-tl-md border-border-subtle bg-surface'}`}>
                                                <div className="font-medium leading-relaxed text-foreground"><MathRenderer content={reply.content} /></div>
                                                {reply.imageUrl && (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={reply.imageUrl} alt="Attachment" className="mt-3 max-w-xs rounded-lg" />
                                                )}
                                                <span className="mt-3 block text-sm text-muted-ink">{new Date(reply.createdAt).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {activeQuery.status === 'OPEN' && (
                                <div className="border-t border-border-subtle p-5">
                                    <div className="mb-4 rounded-2xl border border-amber-300/60 bg-amber-50 p-4 dark:border-amber-300/20 dark:bg-amber-400/5">
                                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                            <p className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200"><Sparkles className="h-4 w-4" aria-hidden />AI draft: check it before sending. The student hasn&apos;t seen it.</p>
                                            <div className="flex gap-2">
                                                {activeQuery.aiDraft && (
                                                    <button type="button" onClick={() => { setReplyText(activeQuery.aiDraft); setUsedDraft(true); }} className="app-secondary">Use this draft</button>
                                                )}
                                                <button type="button" onClick={() => redraft(activeQuery.id)} disabled={drafting} className="app-secondary"><RefreshCw className={`h-4 w-4 ${drafting ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden />{activeQuery.aiDraft ? 'New draft' : 'Write a draft'}</button>
                                            </div>
                                        </div>
                                        {activeQuery.aiDraft
                                            ? <div className="max-h-48 overflow-y-auto text-sm text-foreground"><MathRenderer content={activeQuery.aiDraft} /></div>
                                            : <p className="text-sm text-muted-ink">No draft yet. It is usually ready a few minutes after the doubt arrives.</p>}
                                    </div>
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                                        <textarea
                                            rows={3}
                                            value={replyText}
                                            onChange={e => setReplyText(e.target.value)}
                                            aria-label="Your reply"
                                            placeholder="Write your explanation, or start from the draft above."
                                            className="app-field flex-1 py-3 font-medium"
                                        />
                                        <button
                                            type="button"
                                            aria-label="Send reply"
                                            onClick={handleSendReply}
                                            disabled={sendingReply || !replyText.trim()}
                                            className="app-primary"
                                        >
                                            {sendingReply ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                                            Send
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="dashboard-empty flex min-h-[24rem] flex-col items-center justify-center text-center">
                            <h2 className="mb-2 font-display text-2xl font-semibold text-foreground">No Query Selected</h2>
                            <p className="max-w-sm text-muted-ink">Select a student&apos;s doubt from the list to review and respond.</p>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
