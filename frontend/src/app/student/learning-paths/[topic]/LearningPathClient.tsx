'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Clock, Loader2, RotateCcw, Target, Trophy } from 'lucide-react';
import toast from 'react-hot-toast';
import MathRenderer from '@/components/MathRenderer';
import LearningPathQuestionCard from '@/components/LearningPathQuestionCard';
import { readJsonResponse } from '@/lib/http-json';
import { GUIDED_ACCURACY_THRESHOLD, GUIDED_MIN_ATTEMPTS } from '@/lib/learning-path';
import { EmptyState, ErrorState, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG } from '../../_components/screen';

const STATUS_BAR = 'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-muted px-4 py-3 text-sm font-bold text-foreground';

type Stage = 'EXAMPLES' | 'GUIDED_PRACTICE' | 'TIMED_QUIZ' | 'RECOVERY_PRACTICE' | 'COMPLETED';

type PathDetail = {
  topic: string;
  stage: Stage;
  examplesRequired: number;
  examplesViewedCount: number;
  examplesViewedIds: string[];
  examples: { id: string; content: string; explanation: string; difficulty: string }[];
  guidedAttempted: number;
  guidedCorrect: number;
  quizScore: number | null;
  recoveryQuestionIds: string[];
};

export default function LearningPathClient({ topicParam }: { topicParam: string }) {
  const topic = decodeURIComponent(topicParam);
  const encodedTopic = encodeURIComponent(topic);
  const [detail, setDetail] = useState<PathDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch(`/api/student/learning-paths/${encodedTopic}`)
      .then((response) => response.json())
      .then((data) => setDetail(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [encodedTopic]);

  const back = { href: '/student/learning-paths', label: 'All learning paths' };
  if (loading) return <Screen width="max-w-3xl"><RowsSkeleton rows={3} label="Loading this learning path" /></Screen>;
  if (!detail) return (
    <Screen width="max-w-3xl">
      <ScreenHeader title={topic} back={back} />
      <ErrorState message="Could not load this path." onRetry={load} />
    </Screen>
  );

  return (
    <Screen width="max-w-3xl">
      <ScreenHeader
        title={topic}
        back={back}
        description={<>
          {detail.stage === 'EXAMPLES' && 'Step 1 of 4: worked examples'}
          {detail.stage === 'GUIDED_PRACTICE' && 'Step 2 of 4: guided practice'}
          {detail.stage === 'TIMED_QUIZ' && 'Step 3 of 4: timed quiz'}
          {detail.stage === 'RECOVERY_PRACTICE' && 'Step 4 of 4: recovery practice'}
          {detail.stage === 'COMPLETED' && 'Path complete!'}
        </>}
      />

        {detail.stage === 'EXAMPLES' && <ExamplesStage topic={topic} encodedTopic={encodedTopic} detail={detail} onAdvance={load} />}
        {detail.stage === 'GUIDED_PRACTICE' && <GuidedPracticeStage topic={topic} encodedTopic={encodedTopic} detail={detail} onAdvance={load} />}
        {detail.stage === 'TIMED_QUIZ' && <TimedQuizStage encodedTopic={encodedTopic} onAdvance={load} />}
        {detail.stage === 'RECOVERY_PRACTICE' && <RecoveryStage topic={topic} encodedTopic={encodedTopic} detail={detail} onAdvance={load} />}
        {detail.stage === 'COMPLETED' && <CompletedStage topic={topic} detail={detail} />}
    </Screen>
  );
}

function ExamplesStage({ encodedTopic, detail, onAdvance }: { topic: string; encodedTopic: string; detail: PathDetail; onAdvance: () => void }) {
  const [marking, setMarking] = useState(false);
  // Land on the first not-yet-reviewed example rather than always example 1,
  // so returning to this stage doesn't force re-clicking through ones already done.
  const firstUnviewed = detail.examples.findIndex((ex) => !detail.examplesViewedIds.includes(ex.id));
  const [index, setIndex] = useState(firstUnviewed === -1 ? 0 : firstUnviewed);

  if (detail.examples.length === 0) {
    return <EmptyState icon={BookOpen} title="No worked examples available for this topic yet." />;
  }

  const example = detail.examples[index];
  const viewed = detail.examplesViewedIds.includes(example.id);

  const markViewed = async () => {
    setMarking(true);
    try {
      const response = await fetch(`/api/student/learning-paths/${encodedTopic}/examples/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: example.id }),
      });
      if (!response.ok) {
        toast.error('Could not record this. Try again.');
        return;
      }
      if (index + 1 < detail.examples.length) {
        setIndex(index + 1);
      }
      onAdvance();
    } finally {
      setMarking(false);
    }
  };

  return (
    <div>
      <div className={STATUS_BAR}>
        <span>Example {index + 1} of {detail.examples.length}</span>
        <span>Reviewed {detail.examplesViewedCount} of {detail.examplesRequired} required</span>
      </div>
      <article key={example.id} className={`${PANEL} p-5 sm:p-6 ${viewed ? 'border-emerald-300 dark:border-emerald-500/40' : ''}`}>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-bold text-muted-ink">
          <BookOpen className="h-4 w-4" aria-hidden="true" />Worked example
          <span className={TAG}>{example.difficulty.charAt(0) + example.difficulty.slice(1).toLowerCase()}</span>
          {viewed && <span className="ml-auto inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Reviewed</span>}
        </div>
        <div className="mb-3 text-foreground"><MathRenderer content={example.content} /></div>
        <div className="mb-4 rounded-2xl bg-surface-muted p-4 text-sm text-foreground"><MathRenderer content={example.explanation} /></div>
        {!viewed && (
          <button
            type="button"
            onClick={markViewed}
            disabled={marking}
            className="app-primary"
          >
            {marking ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-label="Saving" /> : 'Mark as reviewed'}
          </button>
        )}
      </article>
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="app-secondary"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(detail.examples.length - 1, i + 1))}
          disabled={index === detail.examples.length - 1}
          className="app-secondary"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function GuidedPracticeStage({ topic, encodedTopic, detail, onAdvance }: { topic: string; encodedTopic: string; detail: PathDetail; onAdvance: () => void }) {
  const [question, setQuestion] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [attempted, setAttempted] = useState(detail.guidedAttempted);
  const [correct, setCorrect] = useState(detail.guidedCorrect);

  const fetchNext = () => {
    setLoading(true);
    fetch(`/api/student/practice/next?topic=${encodeURIComponent(topic)}`)
      .then((response) => readJsonResponse<{ question?: any }>(response))
      .then((data) => setQuestion(data?.question ?? null))
      .finally(() => setLoading(false));
  };

  // Once per topic. React's development double-run of effects used to fetch two different random
  // questions, and the page could show one while the other was the one recorded.
  const firstFetchFor = useRef<string | null>(null);
  useEffect(() => {
    if (firstFetchFor.current === topic) return;
    firstFetchFor.current = topic;
    fetchNext();
  }, [topic]);

  const handleAnswered = async (isCorrect: boolean | null) => {
    if (isCorrect === null) {
      // Skipped (invalid/no-option question) -- carries no correctness
      // signal, matches Practice Arena's own skip semantics: doesn't count
      // toward guided-practice attempts either way.
      fetchNext();
      return;
    }
    const response = await fetch(`/api/student/learning-paths/${encodedTopic}/guided/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCorrect }),
    });
    const data = await readJsonResponse<{ progress?: { stage: Stage; guidedAttempted: number; guidedCorrect: number } }>(response);
    if (data?.progress) {
      setAttempted(data.progress.guidedAttempted);
      setCorrect(data.progress.guidedCorrect);
      if (data.progress.stage !== 'GUIDED_PRACTICE') {
        onAdvance();
        return;
      }
    }
    fetchNext();
  };

  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

  return (
    <div>
      <div className={STATUS_BAR}>
        <span>{attempted} attempted (need {GUIDED_MIN_ATTEMPTS}+)</span>
        <span>{accuracy}% accuracy (need {Math.round(GUIDED_ACCURACY_THRESHOLD * 100)}%+)</span>
      </div>
      {loading ? (
        <RowsSkeleton rows={2} label="Loading the next question" />
      ) : !question ? (
        <EmptyState icon={Target} title="No more questions available for this topic right now." />
      ) : (
        <LearningPathQuestionCard key={question.id} question={question} onAnswered={handleAnswered} />
      )}
    </div>
  );
}

function TimedQuizStage({ encodedTopic, onAdvance }: { encodedTopic: string; onAdvance: () => void }) {
  const [questions, setQuestions] = useState<any[] | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const completingRef = useRef(false);
  const quizStartedFor = useRef<string | null>(null);

  useEffect(() => {
    // Starting a quiz picks a random set of questions, so starting twice (React's development
    // double-run of effects) would hand out two different quizzes and show only one of them.
    if (quizStartedFor.current === encodedTopic) return;
    quizStartedFor.current = encodedTopic;
    fetch(`/api/student/learning-paths/${encodedTopic}/quiz/start`, { method: 'POST' })
      .then(async (response) => {
        const data = await readJsonResponse<{ questions?: any[]; startedAt?: string; suggestedSeconds?: number; error?: string }>(response);
        if (!response.ok || !data?.questions) {
          setError(data?.error || 'Could not start the quiz.');
          return;
        }
        setQuestions(data.questions);
        setStartedAt(data.startedAt ?? new Date().toISOString());
        setSecondsLeft(data.suggestedSeconds ?? data.questions.length * 60);
      });
  }, [encodedTopic]);

  useEffect(() => {
    if (!questions || secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [questions, secondsLeft <= 0]);

  const complete = async () => {
    if (!questions || !startedAt || completingRef.current) return;
    completingRef.current = true;
    const response = await fetch(`/api/student/learning-paths/${encodedTopic}/quiz/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionIds: questions.map((q) => q.id), startedAt }),
    });
    if (response.ok) onAdvance();
  };

  useEffect(() => {
    if (questions && secondsLeft === 0) complete();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, questions]);

  const handleAnswered = () => {
    if (!questions) return;
    if (index + 1 >= questions.length) {
      complete();
    } else {
      setIndex((i) => i + 1);
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  if (error) return <p role="alert" className="rounded-3xl border border-amber-200 bg-amber-50 p-6 font-bold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">{error}</p>;
  if (!questions) return <RowsSkeleton rows={2} label="Starting the quiz" />;

  return (
    <div>
      <div className={STATUS_BAR}>
        <span>Question {index + 1} of {questions.length}</span>
        <span className="flex items-center gap-1 tabular-nums" role="timer" aria-label="Time left"><Clock className="h-4 w-4" aria-hidden="true" />{formatTime(secondsLeft)}</span>
      </div>
      <LearningPathQuestionCard key={questions[index].id} question={questions[index]} onAnswered={handleAnswered} autoAdvanceMs={900} />
    </div>
  );
}

function RecoveryStage({ topic, encodedTopic, detail, onAdvance }: { topic: string; encodedTopic: string; detail: PathDetail; onAdvance: () => void }) {
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    // Recompute on entry, in case the student already corrected these via
    // the general Practice Arena mistake-review flow.
    checkStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkStatus = async () => {
    setChecking(true);
    try {
      const response = await fetch(`/api/student/learning-paths/${encodedTopic}/recovery-status`);
      const data = await readJsonResponse<{ progress?: { stage: Stage } }>(response);
      if (data?.progress?.stage === 'COMPLETED') onAdvance();
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className={`${PANEL} p-6 sm:p-8`}>
      <RotateCcw className="mb-4 h-8 w-8 text-amber-600 dark:text-amber-300" aria-hidden="true" />
      <h2 className="mb-2 font-display text-2xl font-semibold text-foreground">{detail.recoveryQuestionIds.length} question{detail.recoveryQuestionIds.length === 1 ? '' : 's'} to correct</h2>
      <p className="mb-6 text-muted-ink">Review the quiz questions you missed. Once you answer them correctly, this path completes automatically.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/student/practice?mode=mistakes&topic=${encodeURIComponent(topic)}`}
          className="app-primary"
        >
          Review now
        </Link>
        <button
          type="button"
          onClick={checkStatus}
          disabled={checking}
          className="app-secondary"
        >
          {checking ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-label="Checking" /> : "I've reviewed — check again"}
        </button>
      </div>
    </section>
  );
}

function CompletedStage({ topic, detail }: { topic: string; detail: PathDetail }) {
  return (
    <section className={`${PANEL} p-6 sm:p-8`}>
      <Trophy className="mb-4 h-8 w-8 text-amber-600 dark:text-amber-300" aria-hidden="true" />
      <h2 className="mb-2 font-display text-2xl font-semibold text-foreground">Path complete!</h2>
      <p className="mb-4 text-muted-ink">You&apos;ve worked through examples, guided practice, and the quiz for {topic}.</p>
      {detail.quizScore !== null && <p className="mb-6 font-bold text-foreground">Quiz score: {detail.quizScore}%</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/student/mastery" className="app-primary">
          <Target className="h-4 w-4" aria-hidden="true" />View mastery
        </Link>
        <Link href="/student/learning-paths" className="app-secondary">
          More paths
        </Link>
      </div>
    </section>
  );
}
