'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Compass, RotateCcw, Target } from 'lucide-react';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader } from '../_components/screen';

type Path = {
  topic: string;
  stage: 'EXAMPLES' | 'GUIDED_PRACTICE' | 'TIMED_QUIZ' | 'RECOVERY_PRACTICE' | 'COMPLETED';
  quizScore: number | null;
  completedAt: string | null;
};

const STAGES: Path['stage'][] = ['EXAMPLES', 'GUIDED_PRACTICE', 'TIMED_QUIZ', 'RECOVERY_PRACTICE', 'COMPLETED'];
const STAGE_LABELS: Record<Path['stage'], string> = {
  EXAMPLES: 'Worked examples',
  GUIDED_PRACTICE: 'Guided practice',
  TIMED_QUIZ: 'Timed quiz',
  RECOVERY_PRACTICE: 'Recovery practice',
  COMPLETED: 'Completed',
};

function StageTracker({ stage }: { stage: Path['stage'] }) {
  const currentIndex = STAGES.indexOf(stage);
  return (
    <span className="flex items-center gap-1" aria-hidden="true">
      {STAGES.map((s, i) => (
        <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= currentIndex ? (stage === 'COMPLETED' ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-foreground') : 'bg-surface-muted'}`} />
      ))}
    </span>
  );
}

export default function LearningPathsClient() {
  const [paths, setPaths] = useState<Path[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/learning-paths')
      .then((data) => { setPaths(data.paths || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };

  return (
    <Screen>
      <ScreenHeader
        title="Learning Paths"
        description="Worked examples, then guided practice, a timed quiz and recovery, one topic at a time."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
      />

        {loading ? (
          <RowsSkeleton rows={3} label="Loading learning paths" />
        ) : failed ? (
          <ErrorState message="Could not load learning paths." onRetry={retry} />
        ) : paths.length === 0 ? (
          <EmptyState icon={Compass} title="No topics available for a learning path yet." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paths.map((path) => (
              <li key={path.topic}>
              <Link
                href={`/student/learning-paths/${encodeURIComponent(path.topic)}`}
                className={`${PANEL} flex h-full flex-col p-5 transition-[border-color,background-color] duration-[var(--dur-micro)] hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-muted`}
              >
                <span className="mb-3 flex items-start justify-between gap-2">
                  <span className="text-lg font-bold text-foreground">{path.topic}</span>
                  {path.stage === 'COMPLETED' ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> : path.stage === 'RECOVERY_PRACTICE' ? <RotateCcw className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden="true" /> : path.stage === 'EXAMPLES' ? <BookOpen className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden="true" /> : <Target className="h-5 w-5 shrink-0 text-muted-ink" aria-hidden="true" />}
                </span>
                <StageTracker stage={path.stage} />
                <span className="mt-2 text-sm font-bold text-muted-ink">{STAGE_LABELS[path.stage]}</span>
                {path.quizScore !== null && <span className="mt-1 text-sm text-muted-ink">Quiz score: {path.quizScore}%</span>}
              </Link>
              </li>
            ))}
          </ul>
        )}
    </Screen>
  );
}
