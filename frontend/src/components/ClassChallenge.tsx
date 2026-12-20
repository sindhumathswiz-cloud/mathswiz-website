'use client';

import React, { useEffect, useState } from 'react';
import { Trophy, Medal, Award, Swords, Target } from 'lucide-react';
import { ErrorState, getJson } from '@/app/student/_components/screen';

interface ChallengeRankEntry {
  userId: string;
  name: string;
  image: string | null;
  value: number;
  rank: number;
}

interface ClassChallengeData {
  id: string;
  title: string;
  metric: 'MOST_PRACTICE' | 'MASTERY_GAIN' | 'POINTS_EARNED';
  startDate: string;
  endDate: string;
}

const METRIC_LABEL: Record<ClassChallengeData['metric'], string> = {
  MOST_PRACTICE: 'questions practiced',
  MASTERY_GAIN: 'mastery gained',
  POINTS_EARNED: 'points earned',
};

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const RANK_ICON: Record<number, React.ReactNode> = {
  1: <Trophy className="h-5 w-5 text-amber-600 dark:text-amber-300" aria-label="First" />,
  2: <Medal className="h-5 w-5 text-muted-ink" aria-label="Second" />,
  3: <Award className="h-5 w-5 text-amber-800 dark:text-amber-400" aria-label="Third" />,
};

export default function ClassChallenge() {
  const [challenge, setChallenge] = useState<ClassChallengeData | null>(null);
  const [ranking, setRanking] = useState<ChallengeRankEntry[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/challenges/class')
      .then((data) => {
        setChallenge(data.challenge ?? null);
        setRanking(data.ranking ?? []);
        setUserRank(data.userRank ?? null);
        setFailed(false);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };

  if (loading) {
    return (
      <div className={`${PANEL} space-y-3 p-8`} role="status" aria-label="Loading the class challenge">
        {[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-2xl bg-surface-muted motion-safe:animate-pulse" />)}
      </div>
    );
  }

  if (failed) return <ErrorState message="Could not load the class challenge." onRetry={retry} />;

  if (!challenge) {
    return (
      <div className={`${PANEL} p-8 text-center`}>
        <Swords className="mx-auto mb-3 h-8 w-8 text-muted-ink" aria-hidden="true" />
        <p className="font-bold text-foreground">No class challenge is running in your batch right now.</p>
      </div>
    );
  }

  const endDate = new Date(challenge.endDate);
  const daysLeft = Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86400000));

  return (
    <div className="space-y-6">
      <div className={`${PANEL} border-l-4 border-l-primary p-5`}>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-foreground">
          <Target className="h-5 w-5 text-muted-ink" aria-hidden="true" />{challenge.title}
        </h2>
        <p className="mt-1 text-muted-ink">
          Ranked by {METRIC_LABEL[challenge.metric]}, {daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : 'ending soon'}
        </p>
        {userRank && (
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-semibold text-foreground">#{userRank}</span>
            <span className="text-muted-ink">Your rank out of {ranking.length} students</span>
          </p>
        )}
      </div>

      <section className={`${PANEL} overflow-hidden`} aria-labelledby="challenge-standings">
        <h2 id="challenge-standings" className="border-b border-border-subtle px-5 py-4 font-display text-2xl font-semibold text-foreground">Standings</h2>
        {ranking.length === 0 ? (
          <p className="px-5 py-6 text-muted-ink">No activity yet. Be the first to make a move.</p>
        ) : (
          <ol className="divide-y divide-border-subtle">
            {ranking.map((entry) => {
              const mine = entry.rank === userRank;
              return (
              <li key={entry.userId} aria-current={mine ? 'true' : undefined} className={`flex items-center gap-3 px-5 py-3 ${mine ? 'bg-surface-muted' : ''}`}>
                <span className="flex w-8 shrink-0 justify-center text-sm font-bold text-muted-ink tabular-nums">{RANK_ICON[entry.rank] ?? `#${entry.rank}`}</span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-sm font-bold text-foreground" aria-hidden="true">{entry.name.charAt(0)}</span>
                <p className="min-w-0 flex-1 truncate font-bold text-foreground">{entry.name}{mine && <span className="ml-2 text-sm text-muted-ink">(you)</span>}</p>
                <div className="text-right">
                  <p className="font-extrabold text-foreground tabular-nums">{entry.value}</p>
                  <p className="text-sm text-muted-ink">{METRIC_LABEL[challenge.metric]}</p>
                </div>
              </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
