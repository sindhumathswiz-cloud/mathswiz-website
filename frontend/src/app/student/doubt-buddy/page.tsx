'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
    Bot, 
    Send, 
    ArrowLeft, 
    UploadCloud, 
    Loader2
} from 'lucide-react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import Link from 'next/link';
import { toast } from 'react-hot-toast';

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

export default function DoubtBuddyPage() {
    return (
        <Suspense fallback={<div role="status" aria-label="Loading Doubt Buddy" className="flex min-h-full items-center justify-center bg-background p-10"><Loader2 className="h-8 w-8 text-muted-ink motion-safe:animate-spin" aria-hidden="true" /></div>}>
            <DoubtBuddyContent />
        </Suspense>
    );
}

function DoubtBuddyContent() {
    const searchParams = useSearchParams();
    const contextQ = searchParams.get('context');
    const questionId = searchParams.get('id');

    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [view, setView] = useState<'CHAT' | 'UPLOAD'>('UPLOAD');
    const [file, setFile] = useState<File | null>(null);

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (contextQ) {
            setView('CHAT');
            setMessages([
                { role: 'assistant', content: `Hello! I see you are stuck on this question. How can I help you? I notice there is specific context to address. What part of the problem feels most challenging to you?` }
            ]);
        }
    }, [contextQ]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleFileUpload = async (selectedFile: File) => {
        if (!selectedFile.type.startsWith('image/')) return toast.error("Please upload an image.");
        setFile(selectedFile);
        setIsAnalyzing(true);
        
        try {
            const formData = new FormData();
            formData.append('image', selectedFile);
            
            const res = await fetch('/api/doubts/analyze', { method: 'POST', body: formData });
            const data = await res.json();
            
            if (data.question) {
                setView('CHAT');
                setMessages([
                    { role: 'assistant', content: `I've analyzed your image! I've found this question:\n\n${data.question.markdown_content}\n\nI recommend we walk through it step-by-step. What have you tried so far?` }
                ]);
            } else {
                toast.error("Could not find a question in the image.");
            }
        } catch (err) {
            toast.error("Extraction failed.");
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleSendMessage = async () => {
        if (!input.trim() || isLoading) return;
        const newMsg: Message = { role: 'user', content: input };
        setMessages(prev => [...prev, newMsg]);
        setInput('');
        setIsLoading(true);

        try {
            const res = await fetch('/api/student/doubt-buddy/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    messages: [...messages, newMsg],
                    questionContext: contextQ || "General math help."
                })
            });
            const data = await res.json();
            if (data.success) {
                setMessages(prev => [...prev, { role: 'assistant', content: data.message }]);
            } else {
                toast.error(data.error || "Tutor error.");
            }
        } catch (err) {
            toast.error("Network error.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <MotionConfig reducedMotion="user">
        <div className="min-h-full bg-background">
            <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
            {/* Context panel */}
            <aside className="flex flex-col rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] lg:self-start">
                <div className="flex items-center gap-3">
                    <Bot className="h-7 w-7 text-brand" aria-hidden="true" />
                    <div>
                        <h1 className="font-display text-2xl font-semibold leading-none text-foreground">Doubt Buddy</h1>
                        <p className="mt-1 text-sm font-bold text-muted-ink">AI Tutor v2</p>
                    </div>
                </div>

                <div className="mt-6 flex-1">
                    {contextQ ? (
                        <div>
                            <h2 className="text-sm font-bold text-muted-ink">Active Question</h2>
                            <div className="mt-2 rounded-2xl bg-surface-muted p-4 text-sm text-foreground">
                                <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                                    {decodeURIComponent(contextQ)}
                                </ReactMarkdown>
                            </div>
                            <button
                                type="button"
                                onClick={() => { window.history.pushState({}, '', '/student/doubt-buddy'); window.location.reload(); }}
                                className="mt-3 inline-flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-bold text-rose-600 transition-colors duration-[var(--dur-micro)] hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:text-rose-900 dark:text-rose-400 dark:hover:text-rose-300"
                            >
                                <XCircle className="h-4 w-4" aria-hidden="true" /> Clear Context
                            </button>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-ink">No active question context found. Upload an image to start a new tutor session.</p>
                    )}
                </div>

                <div className="mt-6 border-t border-border-subtle pt-4">
                    <Link href="/student/practice-arena" className="inline-flex min-h-10 items-center gap-2 rounded-full text-sm font-bold text-brand underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:opacity-80">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Back to Practice
                    </Link>
                </div>
            </aside>

            {/* Main interaction area */}
            <main className="flex min-h-[32rem] flex-col">
                <AnimatePresence mode="wait">
                    {view === 'UPLOAD' && !contextQ ? (
                        <motion.div
                            key="upload"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex flex-1"
                        >
                            <label className="group flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border-subtle bg-surface p-10 text-center transition-colors duration-[var(--dur-short)] hover:border-foreground/40 hover:bg-surface-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus active:bg-surface-muted">
                                <input type="file" className="sr-only" accept="image/*" disabled={isAnalyzing} onChange={(e) => e.target.files && handleFileUpload(e.target.files[0])} />
                                {isAnalyzing ? (
                                    <div className="flex flex-col items-center gap-4" role="status">
                                        <Loader2 className="h-10 w-10 text-muted-ink motion-safe:animate-spin" aria-hidden="true" />
                                        <p className="font-bold text-foreground">AI is reading the problem...</p>
                                    </div>
                                ) : (
                                    <>
                                        <UploadCloud className="h-12 w-12 text-muted-ink" aria-hidden="true" />
                                        <h2 className="mt-4 font-display text-3xl font-semibold text-foreground">Drop your Mathematics doubt here</h2>
                                        <p className="mt-2 max-w-xs text-muted-ink">Snap a photo of your school worksheet or handwritten notes.</p>
                                        <span className="app-primary mt-6 pointer-events-none">Choose a photo</span>
                                    </>
                                )}
                            </label>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="chat"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex flex-1 flex-col rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]"
                        >
                            {/* Chat messages */}
                            <div ref={scrollRef} className="max-h-[60vh] flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
                                {messages.map((m, i) => (
                                    <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] rounded-3xl px-5 py-4 ${
                                            m.role === 'user'
                                                ? 'rounded-br-md bg-foreground text-background'
                                                : 'rounded-bl-md bg-surface-muted text-foreground'
                                        }`}>
                                            <div className="text-sm leading-relaxed lg:text-base">
                                                <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                                                    {m.content}
                                                </ReactMarkdown>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {isLoading && (
                                    <div className="flex justify-start" role="status">
                                        <div className="flex items-center gap-3 rounded-3xl rounded-bl-md bg-surface-muted px-5 py-4">
                                            <Loader2 className="h-4 w-4 text-muted-ink motion-safe:animate-spin" aria-hidden="true" />
                                            <span className="text-sm font-bold text-muted-ink">Tutor is thinking...</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Chat input */}
                            <form
                                onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                                className="flex items-center gap-2 border-t border-border-subtle p-3 sm:p-4"
                            >
                                <label htmlFor="doubt-message" className="sr-only">Message to Doubt Buddy</label>
                                <input
                                    id="doubt-message"
                                    type="text"
                                    placeholder="Explain your approach or ask for a hint..."
                                    value={input}
                                    onChange={e => setInput(e.target.value)}
                                    className="app-field min-w-0 flex-1"
                                />
                                <button
                                    type="submit"
                                    aria-label="Send message"
                                    disabled={!input.trim() || isLoading}
                                    className="app-primary w-12 shrink-0 px-0"
                                >
                                    <Send className="h-5 w-5" aria-hidden="true" />
                                </button>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>
            </div>
        </div>
        </MotionConfig>
    );
}

function XCircle(props: any) {
  return (
    <svg
      aria-hidden="true"
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  )
}
