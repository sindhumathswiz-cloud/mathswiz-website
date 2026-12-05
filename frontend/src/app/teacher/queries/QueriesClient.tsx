'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
    Inbox, 
    CheckCircle2, 
    MessageSquare, 
    Search,
    AlertCircle,
    User,
    ArrowRight,
    Send,
    Loader2,
    Sparkles,
    RefreshCw
} from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import { motion, AnimatePresence } from 'framer-motion';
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
            <div className="flex items-center justify-center min-h-screen">
                <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background p-8 pb-32">
            <div className="max-w-7xl mx-auto space-y-8">

                {/* Header */}
                <div className="bg-white dark:bg-surface p-10 rounded-[3rem] shadow-sm border border-slate-100 dark:border-white/10 flex items-center justify-between">
                    <div>
                        <h1 className="font-display text-4xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-4">
                            <div className="p-3 bg-indigo-50 dark:bg-brand/15 rounded-2xl text-indigo-600 dark:text-brand"><Inbox className="w-8 h-8" /></div>
                            Query Inbox
                        </h1>
                        <p className="text-slate-400 dark:text-slate-500 font-bold mt-3 ml-1">Resolve escalated doubts from your students.</p>
                    </div>
                    <div className="flex gap-4">
                        <div className="bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 px-6 py-4 rounded-3xl font-black flex items-center gap-2 border border-rose-100 dark:border-rose-500/20">
                            <AlertCircle className="w-5 h-5" />
                            {queries.filter(q => q.status === 'OPEN').length} Open
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left: Inbox List */}
                    <div className="lg:col-span-1 space-y-4">
                        <div className="bg-white dark:bg-surface p-4 rounded-3xl shadow-sm border border-slate-100 dark:border-white/10 flex items-center gap-3">
                            <Search className="w-5 h-5 text-slate-400 dark:text-slate-500 ml-2" />
                            <input
                                type="text"
                                placeholder="Search queries..."
                                className="w-full font-bold outline-none text-slate-900 dark:text-white bg-transparent py-2"
                            />
                        </div>

                        <div className="space-y-3 h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                            {queries.length === 0 ? (
                                <div className="text-center p-8 text-slate-400 dark:text-slate-500">
                                    <Inbox className="w-12 h-12 mx-auto mb-3 opacity-50" />
                                    <p className="font-medium">No queries yet</p>
                                </div>
                            ) : queries.map(q => (
                                <button
                                    key={q.id}
                                    onClick={() => { setActiveQuery(q); setReplyText(''); setUsedDraft(false); }}
                                    className={`w-full text-left p-6 rounded-[2rem] border-2 transition-all ${activeQuery?.id === q.id ? 'bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-brand dark:to-brand-violet border-transparent text-white shadow-lg' : 'bg-white dark:bg-surface border-slate-100 dark:border-white/10 hover:border-indigo-200 dark:hover:border-brand/40 hover:shadow-md hover:shadow-indigo-50 dark:hover:shadow-none text-slate-900 dark:text-white'}`}
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-2 h-2 rounded-full ${q.status === 'OPEN' ? 'bg-rose-500' : 'bg-emerald-500'}`}></span>
                                            <span className={`text-[10px] font-black uppercase tracking-widest ${activeQuery?.id === q.id ? 'text-indigo-200' : 'text-slate-400'}`}>{q.status}</span>
                                        </div>
                                        <span className={`text-[10px] font-bold ${activeQuery?.id === q.id ? 'text-indigo-300' : 'text-slate-400'}`}>{new Date(q.createdAt).toLocaleDateString()}</span>
                                    </div>
                                    <h3 className="font-black text-lg mb-1">{q.student?.firstName ? `${q.student.firstName} ${q.student.lastName || ''}` : q.student?.email || 'Unknown'}</h3>
                                    <p className={`text-xs font-bold mb-3 ${activeQuery?.id === q.id ? 'text-indigo-200' : 'text-slate-400'}`}>{q.replies?.length || 0} replies</p>
                                    <p className={`text-sm font-medium line-clamp-2 ${activeQuery?.id === q.id ? 'text-white/90' : 'text-slate-600'}`}>{q.content}</p>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Right: Message Thread */}
                    <div className="lg:col-span-2">
                        <AnimatePresence mode="wait">
                            {activeQuery ? (
                                <motion.div 
                                    key={activeQuery.id}
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="bg-white dark:bg-surface border-2 border-slate-100 dark:border-white/10 rounded-[3rem] min-h-[670px] shadow-sm flex flex-col"
                                >
                                    <div className="p-8 border-b-2 border-slate-50 dark:border-white/10 flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="w-14 h-14 bg-indigo-50 dark:bg-brand/15 rounded-full flex items-center justify-center text-indigo-600 dark:text-brand">
                                                <User className="w-6 h-6" />
                                            </div>
                                            <div>
                                                <h2 className="font-display text-2xl font-black text-slate-900 dark:text-white">{activeQuery.student?.firstName ? `${activeQuery.student.firstName} ${activeQuery.student.lastName || ''}` : activeQuery.student?.email}</h2>
                                                <p className="text-sm font-bold text-slate-400 dark:text-slate-500">{activeQuery.question ? (activeQuery.question.paperExam && activeQuery.question.paperYear ? `${activeQuery.question.paperExam} ${activeQuery.question.paperYear}` : activeQuery.question.topic || 'Question') : 'General doubt'}</p>
                                            </div>
                                        </div>

                                        {activeQuery.status === 'OPEN' && (
                                            <button
                                                onClick={() => handleResolve(activeQuery.id)}
                                                className="bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white px-6 py-3 rounded-2xl font-black transition-colors flex items-center gap-2"
                                            >
                                                <CheckCircle2 className="w-5 h-5" /> Resolve
                                            </button>
                                        )}
                                    </div>

                                    <div ref={threadRef} className="flex-1 max-h-[30rem] min-h-[14rem] p-8 overflow-y-auto space-y-6 bg-slate-50/50 dark:bg-white/[0.02]">
                                        <div className="flex items-start gap-4 max-w-2xl">
                                            <div className="w-10 h-10 bg-indigo-100 dark:bg-brand/15 rounded-full shrink-0 flex items-center justify-center text-indigo-500 dark:text-brand font-bold uppercase">
                                                {(activeQuery.student?.firstName || activeQuery.student?.email || '?').charAt(0)}
                                            </div>
                                            <div className="bg-white dark:bg-surface p-6 rounded-3xl rounded-tl-sm shadow-sm border border-slate-100 dark:border-white/10">
                                                {activeQuery.question && (
                                                    <div className="mb-4 rounded-2xl bg-slate-50 dark:bg-white/5 p-4 text-sm text-slate-700 dark:text-slate-300">
                                                        <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">The question</p>
                                                        <MathRenderer content={activeQuery.question.content} />
                                                        {activeQuery.question.correctAnswer && <p className="mt-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">Printed answer: {activeQuery.question.correctAnswer}</p>}
                                                    </div>
                                                )}
                                                <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed whitespace-pre-wrap">{activeQuery.content}</p>
                                                {activeQuery.imageUrl && (
                                                    <a href={activeQuery.imageUrl} target="_blank" rel="noreferrer">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img src={activeQuery.imageUrl} alt="The student's photo" className="mt-3 max-h-72 rounded-xl border dark:border-white/10" />
                                                    </a>
                                                )}
                                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block mt-3">{new Date(activeQuery.createdAt).toLocaleString()}</span>
                                            </div>
                                        </div>

                                        {(activeQuery.replies || []).map((reply: any) => (
                                            <div key={reply.id} className={`flex items-start gap-4 max-w-2xl ${reply.sender?.role === 'TEACHER' ? 'ml-auto flex-row-reverse' : ''}`}>
                                                <div className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-bold ${
                                                    reply.sender?.role === 'TEACHER'
                                                        ? 'bg-slate-900 dark:bg-white/10 text-white'
                                                        : 'bg-indigo-100 dark:bg-brand/15 text-indigo-500 dark:text-brand'
                                                }`}>
                                                    {(reply.sender?.firstName || '?').charAt(0)}
                                                </div>
                                                <div className={`p-6 rounded-3xl shadow-sm border ${
                                                    reply.sender?.role === 'TEACHER'
                                                        ? 'bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-brand dark:to-brand-violet text-white rounded-tr-sm border-transparent'
                                                        : 'bg-white dark:bg-surface rounded-tl-sm border-slate-100 dark:border-white/10'
                                                }`}>
                                                    <div className={`font-medium leading-relaxed ${reply.sender?.role === 'TEACHER' ? 'text-white' : 'text-slate-800 dark:text-slate-200'}`}><MathRenderer content={reply.content} /></div>
                                                    {reply.imageUrl && (
                                                        <img src={reply.imageUrl} alt="Attachment" className="mt-3 rounded-lg max-w-xs" />
                                                    )}
                                                    <span className={`text-[10px] font-bold block mt-3 ${reply.sender?.role === 'TEACHER' ? 'text-indigo-300' : 'text-slate-400 dark:text-slate-500'}`}>
                                                        {new Date(reply.createdAt).toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {activeQuery.status === 'OPEN' && (
                                        <div className="p-6 border-t-2 border-slate-50 dark:border-white/10 bg-white dark:bg-surface rounded-b-[3rem]">
                                            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-accent-warm/30 dark:bg-accent-warm/10">
                                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                                    <p className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-amber-700 dark:text-accent-warm"><Sparkles className="h-4 w-4" />AI draft: check it before sending. The student hasn&apos;t seen it.</p>
                                                    <div className="flex gap-2">
                                                        {activeQuery.aiDraft && (
                                                            <button type="button" onClick={() => { setReplyText(activeQuery.aiDraft); setUsedDraft(true); }} className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-black text-white hover:bg-amber-600">Use this draft</button>
                                                        )}
                                                        <button type="button" onClick={() => redraft(activeQuery.id)} disabled={drafting} className="inline-flex items-center gap-1 rounded-xl border border-amber-300 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-accent-warm/40 dark:text-accent-warm"><RefreshCw className={`h-3.5 w-3.5 ${drafting ? 'animate-spin' : ''}`} />{activeQuery.aiDraft ? 'New draft' : 'Write a draft'}</button>
                                                    </div>
                                                </div>
                                                {activeQuery.aiDraft
                                                    ? <div className="max-h-48 overflow-y-auto text-sm text-slate-800 dark:text-slate-100"><MathRenderer content={activeQuery.aiDraft} /></div>
                                                    : <p className="text-sm text-slate-600 dark:text-slate-400">No draft yet. It is usually ready a few minutes after the doubt arrives.</p>}
                                            </div>
                                            <div className="flex items-end gap-4">
                                                <textarea
                                                    rows={3}
                                                    value={replyText}
                                                    onChange={e => setReplyText(e.target.value)}
                                                    aria-label="Your reply"
                                                    placeholder="Write your explanation, or start from the draft above."
                                                    className="flex-1 bg-slate-50 dark:bg-white/5 border-2 border-slate-100 dark:border-white/10 rounded-3xl px-6 py-4 font-medium text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400 dark:focus:border-brand focus:bg-white dark:focus:bg-white/10 transition-colors"
                                                />
                                                <button
                                                    aria-label="Send reply"
                                                    onClick={handleSendReply}
                                                    disabled={sendingReply || !replyText.trim()}
                                                    className="bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-brand dark:to-brand-violet hover:opacity-90 text-white p-4 rounded-full shadow-lg transition-transform hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
                                                >
                                                    {sendingReply ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </motion.div>
                            ) : (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="h-[670px] border-4 border-dashed border-slate-200 dark:border-white/10 rounded-[3rem] flex flex-col items-center justify-center text-center p-12"
                                >
                                    <div className="w-24 h-24 bg-slate-50 dark:bg-white/5 rounded-full flex items-center justify-center mb-6">
                                        <MessageSquare className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                                    </div>
                                    <h2 className="font-display text-2xl font-black text-slate-900 dark:text-white mb-2">No Query Selected</h2>
                                    <p className="text-slate-400 dark:text-slate-500 font-bold max-w-sm">Select a student's doubt from the left panel to review and respond.</p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </div>
        </div>
    );
}
