'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    ChevronRight,
    Zap,
    BrainCircuit,
    Trophy,
    Flame,
    History,
    Target,
    Loader2,
    CheckCircle2,
    XCircle,
    ArrowRight,
    MessageSquareQuote,
    HelpCircle,
    Sparkles,
    SlidersHorizontal,
    Wand2,
    RotateCcw,
    Clock,
    SkipForward,
    Pin,
    Bookmark,
    AlertTriangle
} from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import QuestionTags from '@/components/QuestionTags';
import QuestionTrustBadge from '@/components/QuestionTrustBadge';
import toast from 'react-hot-toast';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { parseQuestionOptions } from '@/lib/arena-answer';
import { readJsonResponse } from '@/lib/http-json';

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

// Hum controls for this screen: the current choice is an ink pill; tools are quiet text buttons.
const CHIP = (on: boolean) => `min-h-10 rounded-full border px-4 text-sm font-bold transition-[background-color,border-color,color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px disabled:opacity-50 ${on ? 'border-foreground bg-foreground text-background' : 'border-border-subtle bg-surface text-foreground hover:bg-surface-muted'}`;
const TOOL = 'inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-40';
const LINK = 'font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export default function PracticeArena() {
    return (
        <Suspense fallback={
            <div className="flex min-h-full items-center justify-center bg-background p-10" role="status" aria-label="Loading">
                <Loader2 className="h-10 w-10 text-brand motion-safe:animate-spin" aria-hidden />
            </div>
        }>
            <PracticeArenaInner />
        </Suspense>
    );
}

function PracticeArenaInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [question, setQuestion] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    // Distinct from "no question yet" (question === null): set only when
    // the fetch itself failed (network error, 429, 500, ...) rather than
    // succeeding with zero matching candidates, so the UI can tell a
    // student "something's wrong, retry" instead of silently rendering
    // the same empty-state copy as a genuinely empty arena.
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [hint, setHint] = useState<string | null>(null);
    const [isHintLoading, setIsHintLoading] = useState(false);
    const [isFlagging, setIsFlagging] = useState(false);
    const [isBookmarking, setIsBookmarking] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportReason, setReportReason] = useState('');
    const [isReporting, setIsReporting] = useState(false);
    const [streak, setStreak] = useState(0);
    const [startTime, setStartTime] = useState(Date.now());
    const [stats, setStats] = useState({ correct: 0, total: 0 });

    // Practice setup: which topic/difficulty to pull from, a queue of
    // AI-generated or mistake-review questions waiting to be shown, and the
    // student's own weakest topics (for the "Recommended for you" shortcuts).
    const [showSetup, setShowSetup] = useState(false);
    const [topicFilter, setTopicFilter] = useState('');
    const [difficultyFilter, setDifficultyFilter] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [recommended, setRecommended] = useState<string[]>([]);
    const queueRef = useRef<any[]>([]);
    const [queueCount, setQueueCount] = useState(0);

    // Mistake-revision queue: questions the student previously got wrong and
    // hasn't corrected since. mistakesDue is the count that's actually due
    // on the spaced-review schedule (shown as a nudge); isReviewingMistakes
    // tracks whether the current session queue came from "review my mistakes".
    const [mistakesDue, setMistakesDue] = useState(0);
    const [isReviewingMistakes, setIsReviewingMistakes] = useState(false);
    const [isLoadingMistakes, setIsLoadingMistakes] = useState(false);

    // Per-question stopwatch, purely for the on-screen display. The value
    // actually persisted with the attempt is computed separately from
    // `startTime` at submit/skip time, so a throttled background tab can
    // never under-count what gets stored — only the live ticker.
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    useEffect(() => {
        fetchMistakesDue();
        const mode = searchParams?.get('mode');
        if (mode === 'mistakes') {
            fetchRecommendedTopics();
            handleReviewMistakes();
        } else if (mode === 'smart') {
            // One-tap Smart Practice: jump straight into the student's
            // single weakest topic instead of the default unfiltered feed.
            // Falls back to ordinary practice when there's no mastery
            // history yet (new student, nothing to recommend from).
            fetchRecommendedTopics().then((topics) => {
                if (topics.length > 0) {
                    handlePracticeTopic(topics[0]);
                } else {
                    fetchNextQuestion();
                }
            });
        } else {
            fetchRecommendedTopics();
            fetchNextQuestion();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Ticks every second while a question is live, freezes the instant it's
    // answered/skipped, and resets when the next question loads.
    useEffect(() => {
        if (!question || isSubmitted) return;
        setElapsedSeconds(0);
        const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
        return () => clearInterval(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [question?.id, isSubmitted]);

    const formatElapsed = (totalSeconds: number) => {
        const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
        const s = (totalSeconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    const fetchRecommendedTopics = async (): Promise<string[]> => {
        try {
            const res = await fetch('/api/student/mastery');
            const data = await readJsonResponse<{ topics?: { topic: string; masteryScore: number }[] }>(res);
            if (res.ok && Array.isArray(data?.topics)) {
                // /api/student/mastery already sorts weakest-first.
                const topics = data.topics.slice(0, 3).map(t => t.topic).filter(Boolean);
                setRecommended(topics);
                return topics;
            }
        } catch (err) {
            // Non-critical — the setup panel just shows no shortcuts.
        }
        return [];
    };

    const fetchMistakesDue = async () => {
        try {
            const res = await fetch('/api/student/practice/mistakes');
            const data = await readJsonResponse<{ dueCount?: number }>(res);
            if (res.ok && typeof data?.dueCount === 'number') setMistakesDue(data.dueCount);
        } catch (err) {
            // Non-critical — the badge just doesn't show.
        }
    };

    const handleReviewMistakes = async () => {
        setIsLoadingMistakes(true);
        try {
            const topic = searchParams?.get('topic');
            const qs = topic ? `&topic=${encodeURIComponent(topic)}` : '';
            const res = await fetch(`/api/student/practice/mistakes?scope=all${qs}`);
            const data = await readJsonResponse<{ questions?: any[] }>(res);
            if (!res.ok || !Array.isArray(data?.questions) || data.questions.length === 0) {
                toast.error("No mistakes to review right now: nice work!");
                return;
            }
            queueRef.current = [...data.questions];
            setQueueCount(queueRef.current.length);
            setIsReviewingMistakes(true);
            setShowSetup(false);
            fetchNextQuestion();
        } catch (err) {
            toast.error("Could not load your mistakes right now.");
        } finally {
            setIsLoadingMistakes(false);
        }
    };

    const fetchNextQuestion = async (overrides?: { topic?: string; difficulty?: string }) => {
        setLoading(true);
        setFetchError(null);
        setSelectedOption(null);
        setIsSubmitted(false);
        setHint(null);
        setStartTime(Date.now());

        // Serve from the queue first (AI-generated or mistake-review), if
        // there's anything in it.
        const queued = queueRef.current.shift();
        setQueueCount(queueRef.current.length);
        if (queued) {
            setQuestion(queued);
            setLoading(false);
            return;
        }
        if (isReviewingMistakes) {
            // Queue just ran out — the review session is over. Fall back to
            // ordinary adaptive practice rather than showing "Arena Empty".
            setIsReviewingMistakes(false);
            fetchMistakesDue();
        }

        try {
            const topic = overrides?.topic ?? topicFilter;
            const difficulty = overrides?.difficulty ?? difficultyFilter;
            const params = new URLSearchParams();
            if (topic) params.set('topic', topic);
            if (difficulty) params.set('difficulty', difficulty);
            const qs = params.toString();
            const res = await fetch(`/api/student/practice/next${qs ? `?${qs}` : ''}`);
            // A 404 here means the server checked and genuinely found no
            // matching question — that's the real "Arena Empty" case.
            // Anything else non-ok (429 rate-limited, 5xx, ...) means the
            // check itself failed, which is a different, actionable state.
            if (res.status === 404) {
                setQuestion(null);
                return;
            }
            if (!res.ok) {
                const retryAfter = res.headers.get('Retry-After');
                const body = await readJsonResponse<{ error?: string }>(res).catch(() => null);
                throw new Error(
                    body?.error ||
                    (res.status === 429
                        ? `Too many requests${retryAfter ? `: try again in ${retryAfter}s` : ': please wait a moment and try again'}.`
                        : `The server returned an error (${res.status}).`)
                );
            }
            const data = await readJsonResponse<{ question?: unknown }>(res);
            if (!data?.question) throw new Error('The server response was empty or invalid.');
            setQuestion(data.question);
        } catch (err) {
            setQuestion(null);
            setFetchError(err instanceof Error ? err.message : 'Could not fetch a question. Please try again.');
            toast.error("Could not fetch question");
        } finally {
            setLoading(false);
        }
    };

    const handlePracticeTopic = (topic: string) => {
        setTopicFilter(topic);
        setShowSetup(false);
        fetchNextQuestion({ topic });
    };

    const handleGenerate = async () => {
        if (!topicFilter.trim()) return toast.error("Enter a topic first");
        setIsGenerating(true);
        try {
            const res = await fetch('/api/student/practice/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // Omitting difficulty when the student hasn't picked one lets
                // the server derive a mastery-weighted band instead of
                // defaulting every generation to MEDIUM.
                body: JSON.stringify({ topic: topicFilter, difficulty: difficultyFilter || undefined, count: 5 }),
            });
            const data = await readJsonResponse<{ success?: boolean; questions?: any[]; error?: string; generated?: number }>(res);
            if (!res.ok || !data?.success || !Array.isArray(data.questions) || data.questions.length === 0) {
                toast.error(data?.error || 'Could not generate new questions right now.');
                return;
            }
            queueRef.current.push(...data.questions);
            setQueueCount(queueRef.current.length);
            toast.success(
                data.generated ? `Generated ${data.generated} new question${data.generated === 1 ? '' : 's'}!` : 'Loaded matching questions from the bank!'
            );
            setShowSetup(false);
            fetchNextQuestion({ topic: topicFilter, difficulty: difficultyFilter });
        } catch (err) {
            toast.error("The generator could not be reached. Please try again.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleOptionSelect = (opt: string) => {
        if (isSubmitted) return;
        setSelectedOption(opt);
    };

    const handleSubmit = async () => {
        if (!selectedOption || !question) return;
        
        const isCorrect = selectedOption === question.correctAnswer;
        const timeSpent = Math.floor((Date.now() - startTime) / 1000);
        
        setIsSubmitted(true);
        if (isCorrect) {
            setStreak(s => s + 1);
            setStats(prev => ({ ...prev, correct: prev.correct + 1, total: prev.total + 1 }));
            toast.success("Brilliant! Correct Answer.");
        } else {
            setStreak(0);
            setStats(prev => ({ ...prev, total: prev.total + 1 }));
            toast.error("Not quite. Check the solution below.");
        }

        // Save progress in background
        try {
            await fetch('/api/student/practice/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    questionId: question.id,
                    selectedOption,
                    timeSpent,
                    isCorrect
                })
            });
        } catch (err) {
            console.error("Failed to save progress");
        }
    };

    const handleSkip = async () => {
        if (!question || isSubmitted) return;
        const timeSpent = Math.floor((Date.now() - startTime) / 1000);
        const skippedId = question.id;

        // A skip breaks the streak, same as a miss — it isn't counted
        // against session accuracy though, since no answer was attempted.
        setStreak(0);

        try {
            await fetch('/api/student/practice/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: skippedId, skipped: true, timeSpent })
            });
        } catch (err) {
            console.error("Failed to record skip");
        }

        toast("Skipped, moving on.");
        fetchNextQuestion();
    };

    const flagQuestion = async () => {
        if (!question || isFlagging) return;
        setIsFlagging(true);
        try {
            const res = await fetch('/api/student/mistakes/notebook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: question.id }),
            });
            if (!res.ok) throw new Error('Flag failed');
            toast.success('Pinned to My Mistakes notebook');
        } catch (err) {
            toast.error('Could not pin this question right now.');
        } finally {
            setIsFlagging(false);
        }
    };

    const bookmarkQuestion = async () => {
        if (!question || isBookmarking) return;
        setIsBookmarking(true);
        try {
            const res = await fetch('/api/student/bookmarks/quick', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionId: question.id }),
            });
            if (!res.ok) throw new Error('Bookmark failed');
            toast.success('Bookmarked!');
        } catch (err) {
            toast.error('Could not bookmark this question right now.');
        } finally {
            setIsBookmarking(false);
        }
    };

    const reportQuestionIncorrect = async () => {
        if (!question || isReporting || !reportReason.trim()) return;
        setIsReporting(true);
        try {
            const res = await fetch(`/api/student/questions/${question.id}/flag`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reason: reportReason.trim() }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) throw new Error(data?.error || 'Report failed');
            toast.success("Reported. An admin will review it, and we'll let you know what happens.");
            setShowReportModal(false);
            setReportReason('');
            fetchNextQuestion();
        } catch (err: any) {
            toast.error(err?.message || 'Could not report this question right now.');
        } finally {
            setIsReporting(false);
        }
    };

    const getHint = async () => {
        if (!question || isHintLoading) return;
        setIsHintLoading(true);
        try {
            const res = await fetch('/api/student/practice/hint', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ questionContent: question.content })
            });
            const data = await readJsonResponse<{ hint?: string }>(res);
            if (!res.ok || !data?.hint) throw new Error('Hint response was empty or invalid');
            setHint(data.hint);
        } catch (err) {
            toast.error("Doubt Buddy is busy.");
        } finally {
            setIsHintLoading(false);
        }
    };

    if (loading) return (
        <div className="min-h-full bg-background" role="status" aria-label="Loading a question">
            <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6 md:px-8 md:py-10">
                <div className="h-9 w-72 max-w-full rounded-full bg-surface-muted motion-safe:animate-pulse" />
                <div className="rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
                    <div className="mb-6 h-5 w-2/3 rounded-full bg-surface-muted motion-safe:animate-pulse" />
                    <div className="space-y-3">
                        {[0, 1, 2, 3].map(i => <div key={i} className="h-16 rounded-2xl bg-surface-muted motion-safe:animate-pulse" />)}
                    </div>
                </div>
            </div>
        </div>
    );

    if (fetchError) return (
        <div className="flex min-h-full items-center justify-center bg-background p-6" data-testid="practice-arena-error">
            <div className="max-w-sm text-center" role="alert">
                <XCircle className="mx-auto mb-4 h-12 w-12 text-rose-600 dark:text-rose-400" aria-hidden />
                <h2 className="font-display text-2xl font-semibold text-foreground">Couldn&apos;t load a question</h2>
                <p className="mb-6 mt-1 text-muted-ink">{fetchError}</p>
                <div className="flex flex-col items-center gap-3">
                    <button onClick={() => fetchNextQuestion()} className="app-primary">
                        <RotateCcw className="h-4 w-4" aria-hidden />
                        Try Again
                    </button>
                    <button onClick={() => router.back()} className={`min-h-10 text-sm ${LINK}`}>Return to Dashboard</button>
                </div>
            </div>
        </div>
    );

    if (!question) return (
        <div className="flex min-h-full items-center justify-center bg-background p-6">
            <div className="max-w-sm text-center">
                <HelpCircle className="mx-auto mb-4 h-12 w-12 text-muted-ink" aria-hidden />
                <h2 className="font-display text-2xl font-semibold text-foreground">Arena Empty</h2>
                <p className="mb-6 mt-1 text-muted-ink">
                    {topicFilter || difficultyFilter
                        ? `No approved questions match "${topicFilter || 'this'}"${difficultyFilter ? ` at ${difficultyFilter}` : ''} yet.`
                        : 'No questions match your current profile.'}
                </p>
                <div className="flex flex-col items-center gap-3">
                    {(topicFilter || difficultyFilter) && (
                        <>
                            <button onClick={handleGenerate} disabled={isGenerating || !topicFilter.trim()} className="app-primary">
                                {isGenerating ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Wand2 className="h-4 w-4" aria-hidden />}
                                Generate Questions For This Topic
                            </button>
                            <button
                                onClick={() => { setTopicFilter(''); setDifficultyFilter(''); fetchNextQuestion({ topic: '', difficulty: '' }); }}
                                className={`min-h-10 text-sm ${LINK}`}
                            >
                                Clear filters
                            </button>
                        </>
                    )}
                    <button onClick={() => router.back()} className={`min-h-10 text-sm ${LINK}`}>Return to Dashboard</button>
                </div>
            </div>
        </div>
    );

    const options = parseQuestionOptions(question.options);
    const answeredRight = selectedOption === question.correctAnswer;

    return (
        <MotionConfig reducedMotion="user">
        <div className="min-h-full bg-background pb-16">
            <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 md:px-8 md:py-10">
                {/* Header: the title, the session figures and the two controls */}
                <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="font-display text-3xl font-semibold text-foreground">Adaptive Practice Arena</h1>
                        <p className="mt-1 text-base text-muted-ink">Nurturing Mastery Room</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {mistakesDue > 0 && !isReviewingMistakes && (
                            <button onClick={handleReviewMistakes} disabled={isLoadingMistakes} className="app-secondary">
                                {isLoadingMistakes ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <RotateCcw className="h-4 w-4" aria-hidden />}
                                Review {mistakesDue} Mistake{mistakesDue === 1 ? '' : 's'}
                            </button>
                        )}
                        <button
                            onClick={() => setShowSetup(s => !s)}
                            aria-expanded={showSetup}
                            aria-controls="practice-setup"
                            className={showSetup ? 'app-secondary !border-foreground !bg-foreground !text-background' : 'app-secondary'}
                        >
                            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Setup
                        </button>
                    </div>
                </header>

                <dl className="mb-6 grid grid-cols-3 divide-x divide-border-subtle rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
                    <div className="px-4 py-3 sm:px-6">
                        <dt className="flex items-center gap-1.5 text-sm font-bold text-muted-ink"><Flame className={`h-4 w-4 ${streak > 0 ? 'text-amber-600 dark:text-amber-300' : ''}`} aria-hidden />Streak</dt>
                        <dd className="text-xl font-black text-foreground tabular-nums">{streak}</dd>
                    </div>
                    <div className="px-4 py-3 sm:px-6">
                        <dt className="flex items-center gap-1.5 text-sm font-bold text-muted-ink"><Target className="h-4 w-4" aria-hidden />Session</dt>
                        <dd className="text-xl font-black text-foreground tabular-nums">{stats.correct}/{stats.total}</dd>
                    </div>
                    <div className="px-4 py-3 sm:px-6">
                        <dt className="flex items-center gap-1.5 text-sm font-bold text-muted-ink"><Clock className="h-4 w-4" aria-hidden />This question</dt>
                        <dd className={`text-xl font-black tabular-nums ${isSubmitted ? 'text-muted-ink' : 'text-foreground'}`}>{formatElapsed(elapsedSeconds)}</dd>
                    </div>
                </dl>

                {/* Practice setup: topic/difficulty filter + on-demand AI generation */}
                {showSetup && (
                    <section id="practice-setup" aria-label="Practice setup" className="mb-6 space-y-5 rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
                        {recommended.length > 0 && (
                            <div>
                                <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-muted-ink">
                                    <Sparkles className="h-4 w-4" aria-hidden /> Recommended for you: needs the most work
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {recommended.map(topic => (
                                        <button key={topic} onClick={() => handlePracticeTopic(topic)} className={CHIP(false)}>
                                            {topic}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap items-end gap-4">
                            <div className="min-w-[200px] flex-1 space-y-1.5">
                                <label htmlFor="practice-topic" className="block text-sm font-bold text-foreground">Topic</label>
                                <input
                                    id="practice-topic"
                                    type="text"
                                    value={topicFilter}
                                    onChange={e => setTopicFilter(e.target.value)}
                                    placeholder="e.g. Integrals, Probability"
                                    className="app-field"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-sm font-bold text-foreground" id="practice-difficulty">Difficulty</p>
                                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="practice-difficulty">
                                    <button onClick={() => setDifficultyFilter('')} aria-pressed={difficultyFilter === ''} className={CHIP(difficultyFilter === '')}>
                                        Any
                                    </button>
                                    {DIFFICULTIES.map(d => (
                                        <button key={d} onClick={() => setDifficultyFilter(d)} aria-pressed={difficultyFilter === d} className={CHIP(difficultyFilter === d)}>
                                            {d.charAt(0) + d.slice(1).toLowerCase()}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button onClick={() => { setShowSetup(false); fetchNextQuestion(); }} className="app-secondary">
                                Apply Filter
                            </button>
                            <button onClick={handleGenerate} disabled={isGenerating || !topicFilter.trim()} className="app-secondary">
                                {isGenerating ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Wand2 className="h-4 w-4" aria-hidden />}
                                Generate 5 New Questions
                            </button>
                        </div>
                        <p className="text-sm text-muted-ink">
                            Generated questions go straight into this session&apos;s queue. They also join the question bank pending a teacher&apos;s review before other students see them.
                        </p>
                    </section>
                )}

                {isReviewingMistakes && (
                    <div className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 dark:border-amber-400/20 dark:bg-amber-400/10">
                        <RotateCcw className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden />
                        <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                            Reviewing your mistakes: {queueCount + 1} left this session.
                            {typeof question.missCount === 'number' && question.missCount > 1 && (
                                <span> You&apos;ve missed this one {question.missCount} times.</span>
                            )}
                        </p>
                    </div>
                )}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={question.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-6"
                    >
                        {/* Question Card */}
                        <div className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-8">
                            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center rounded-full bg-surface-muted px-3 py-1 text-sm font-bold text-foreground">{question.subject}, {question.topic}</span>
                                <span className="text-sm text-muted-ink tabular-nums">Q-ID: {question.id.slice(-6)}</span>
                            </div>
                            <div className="mb-4 text-xl font-bold leading-relaxed text-foreground">
                                <MathRenderer content={question.content} /><QuestionFigures questionId={question.id} />
                            </div>
                            <QuestionTags tags={question.tags} className="mb-8" />

                            <div className="grid grid-cols-1 gap-3">
                                {options.map((opt: string, idx: number) => {
                                    const letter = String.fromCharCode(65 + idx);
                                    const isSelected = selectedOption === letter;
                                    const isCorrect = isSubmitted && letter === question.correctAnswer;
                                    const isWrong = isSubmitted && isSelected && letter !== question.correctAnswer;

                                    return (
                                        <button
                                            type="button"
                                            key={idx}
                                            data-testid={`option-${letter}`}
                                            aria-pressed={isSelected}
                                            onClick={() => handleOptionSelect(letter)}
                                            className={`group flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition-[background-color,border-color] duration-[var(--dur-micro)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:gap-5 ${
                                                isCorrect ? 'border-emerald-600 bg-emerald-50 dark:border-emerald-400/60 dark:bg-emerald-500/10' :
                                                isWrong ? 'border-rose-600 bg-rose-50 dark:border-rose-400/60 dark:bg-rose-500/10' :
                                                isSelected ? 'border-foreground bg-surface-muted' :
                                                'border-border-subtle hover:border-slate-400 hover:bg-surface-muted/60'
                                            }`}
                                        >
                                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 text-sm font-black transition-colors duration-[var(--dur-micro)] ${
                                                isCorrect ? 'border-emerald-700 bg-emerald-700 text-white' :
                                                isWrong ? 'border-rose-700 bg-rose-700 text-white' :
                                                isSelected ? 'border-foreground bg-foreground text-background' :
                                                'border-border-subtle bg-surface text-muted-ink'
                                            }`}>
                                                {letter}
                                            </span>
                                            <span className="min-w-0 text-lg font-bold text-foreground">
                                                <MathRenderer content={opt} />
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {options.length === 0 && (
                                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                                    This question has an invalid or incomplete option list. You can skip it safely.
                                </div>
                            )}

                            <div className="mt-8 flex flex-col gap-4 border-t border-border-subtle pt-6 md:flex-row md:items-center md:justify-between">
                                <div className="flex flex-wrap items-center gap-1">
                                    <button onClick={getHint} disabled={isHintLoading || isSubmitted} className={TOOL}>
                                        {isHintLoading ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Zap className="h-4 w-4" aria-hidden />}
                                        Ask Doubt Buddy for a Hint
                                    </button>
                                    <button data-testid="flag-question" onClick={flagQuestion} disabled={isFlagging || !question} title="Pin to My Mistakes notebook" className={TOOL}>
                                        {isFlagging ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Pin className="h-4 w-4" aria-hidden />}
                                        Save for Later
                                    </button>
                                    <button data-testid="bookmark-question" onClick={bookmarkQuestion} disabled={isBookmarking || !question} title="Save to bookmarks" className={TOOL}>
                                        {isBookmarking ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
                                        Save
                                    </button>
                                    <button data-testid="report-question" onClick={() => setShowReportModal(true)} disabled={!question} title="Report this question as incorrect" className={`${TOOL} hover:!text-rose-700 dark:hover:!text-rose-400`}>
                                        <AlertTriangle className="h-4 w-4" aria-hidden />
                                        Report Incorrect
                                    </button>
                                </div>

                                {options.length === 0 ? (
                                    <button onClick={handleSkip} className="app-primary">
                                        Skip Invalid Question
                                    </button>
                                ) : !isSubmitted ? (
                                    <div className="flex items-center gap-2">
                                        <button onClick={handleSkip} className="app-secondary">
                                            <SkipForward className="h-4 w-4" aria-hidden /> Skip
                                        </button>
                                        <button data-testid="submit-answer" onClick={handleSubmit} disabled={!selectedOption} className="app-primary px-7">
                                            Verify Attempt
                                        </button>
                                    </div>
                                ) : (
                                    <button onClick={() => fetchNextQuestion()} className="app-primary px-7">
                                        Next Challenge <ArrowRight className="h-4 w-4" aria-hidden />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Hint / Solution Panel */}
                        {hint && (
                            <div className="flex gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-400/20 dark:bg-amber-400/10" aria-live="polite">
                                <MessageSquareQuote className="mt-0.5 h-5 w-5 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden />
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-amber-900 dark:text-amber-200">Doubt Buddy Hint</p>
                                    <div className="text-base leading-relaxed text-foreground">
                                        <MathRenderer content={hint} />
                                    </div>
                                </div>
                            </div>
                        )}

                        {isSubmitted && (
                            <div className={`flex gap-4 rounded-3xl border p-6 ${answeredRight ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-400/20 dark:bg-emerald-500/10' : 'border-rose-200 bg-rose-50 dark:border-rose-400/20 dark:bg-rose-500/10'}`} aria-live="polite">
                                {answeredRight ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-400" aria-hidden />}
                                <div className="min-w-0 flex-1 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h2 className={`text-base font-bold ${answeredRight ? 'text-emerald-800 dark:text-emerald-300' : 'text-rose-800 dark:text-rose-300'}`}>
                                            Detailed Resolution
                                        </h2>
                                        <QuestionTrustBadge status={question.status} verificationStatus={question.verificationStatus} />
                                    </div>
                                    <div className="text-base leading-relaxed text-foreground">
                                        <MathRenderer content={question.explanation || 'No solution provided. Review the core concepts of this topic.'} />
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>

            {showReportModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
                    onClick={() => !isReporting && setShowReportModal(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="report-title"
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-3xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8"
                    >
                        <div className="mb-2 flex items-center gap-3">
                            <AlertTriangle className="h-5 w-5 text-rose-700 dark:text-rose-400" aria-hidden />
                            <h3 id="report-title" className="font-display text-xl font-semibold text-foreground">Report this question</h3>
                        </div>
                        <p className="mb-5 text-sm text-muted-ink">
                            Tell us what&apos;s wrong: a wrong answer, a bad option, a typo. An admin will review it, and you&apos;ll be notified once it&apos;s resolved.
                        </p>
                        <label htmlFor="report-reason" className="sr-only">What is wrong with this question</label>
                        <textarea
                            id="report-reason"
                            autoFocus
                            value={reportReason}
                            onChange={(e) => setReportReason(e.target.value)}
                            placeholder="e.g. Option C should be the correct answer, not B..."
                            rows={4}
                            className="app-field mb-5 resize-none py-3"
                        />
                        <div className="flex gap-3">
                            <button onClick={() => setShowReportModal(false)} disabled={isReporting} className="app-secondary flex-1">
                                Cancel
                            </button>
                            <button onClick={reportQuestionIncorrect} disabled={isReporting || !reportReason.trim()} className="app-primary flex-1">
                                {isReporting ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <AlertTriangle className="h-4 w-4" aria-hidden />}
                                Submit Report
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
        </MotionConfig>
    );
}
