'use client';

import React, { useEffect, useState } from 'react';
import { Trophy, Medal, Award, TrendingUp, Flame, Star, ShieldOff } from 'lucide-react';
import { ErrorState, getJson } from '@/app/student/_components/screen';

interface LeaderboardEntry {
  userId: string;
  name: string;
  image: string | null;
  rank: number;
  avgAccuracy: number;
  totalPoints: number;
  streak: number;
  testsCompleted: number;
  combinedScore: number;
}

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [totalStudents, setTotalStudents] = useState(0);
  const [enabled, setEnabled] = useState(true);
  const [optedIn, setOptedIn] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () =>
    getJson('/api/student/leaderboard')
      .then(data => {
        if (data.success) {
          setLeaderboard(data.leaderboard);
          setUserRank(data.userRank);
          setTotalStudents(data.totalStudents);
          setEnabled(data.enabled);
          setOptedIn(data.optedIn);
        }
        setFailed(false);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { void load(); }, []);
  const retry = () => { setLoading(true); void load(); };

  const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
  const NOTICE = `${PANEL} p-8 text-center`;

  if (loading) {
    return (
      <div className={`${PANEL} p-8`} role="status" aria-label="Loading the leaderboard">
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-2xl bg-surface-muted motion-safe:animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (failed) return <ErrorState message="Could not load the leaderboard." onRetry={retry} />;

  if (!enabled) {
    return (
      <div className={NOTICE}>
        <ShieldOff className="mx-auto mb-3 h-8 w-8 text-muted-ink" aria-hidden="true" />
        <p className="font-bold text-foreground">Your teacher hasn&apos;t turned on the batch leaderboard yet.</p>
      </div>
    );
  }

  if (!optedIn) {
    return (
      <div className={NOTICE}>
        <ShieldOff className="mx-auto mb-3 h-8 w-8 text-muted-ink" aria-hidden="true" />
        <p className="font-bold text-foreground">You haven&apos;t opted in yet. Turn it on from your Profile to appear on the leaderboard.</p>
      </div>
    );
  }

  const RANK_ICON: Record<number, React.ReactNode> = {
    1: <Trophy className="h-5 w-5 text-amber-600 dark:text-amber-300" aria-label="First" />,
    2: <Medal className="h-5 w-5 text-muted-ink" aria-label="Second" />,
    3: <Award className="h-5 w-5 text-amber-800 dark:text-amber-400" aria-label="Third" />,
  };
  const myId = leaderboard.find((e) => e.rank === userRank)?.userId;

  return (
    <div className="space-y-6">
      {userRank && (
        <div className={`${PANEL} flex items-baseline gap-3 border-l-4 border-l-primary p-5`}>
          <span className="font-display text-4xl font-semibold text-foreground">#{userRank}</span>
          <span className="text-muted-ink">Your rank out of {totalStudents} students</span>
        </div>
      )}

      <section className={`${PANEL} overflow-hidden`} aria-labelledby="all-rankings">
        <h2 id="all-rankings" className="border-b border-border-subtle px-5 py-4 font-display text-2xl font-semibold text-foreground">All Rankings</h2>
        {leaderboard.length === 0 ? (
          <p className="px-5 py-6 text-muted-ink">No rankings yet.</p>
        ) : (
        <ol className="divide-y divide-border-subtle">
          {leaderboard.map((entry) => {
            const mine = entry.userId === myId;
            return (
            <li
              key={entry.userId}
              aria-current={mine ? 'true' : undefined}
              className={`flex items-center gap-3 px-5 py-3 ${mine ? 'bg-surface-muted' : ''}`}
            >
              <span className="flex w-8 shrink-0 justify-center text-sm font-bold text-muted-ink tabular-nums">
                {RANK_ICON[entry.rank] ?? `#${entry.rank}`}
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-sm font-bold text-foreground" aria-hidden="true">
                {entry.name.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-foreground">{entry.name}{mine && <span className="ml-2 text-sm text-muted-ink">(you)</span>}</p>
                <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-ink">
                  <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" aria-hidden="true" /> {entry.totalPoints} pts</span>
                  <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5" aria-hidden="true" /> {entry.streak} streak</span>
                  <span className="flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> {entry.testsCompleted} tests</span>
                </p>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-foreground tabular-nums">{entry.combinedScore}</p>
                <p className="text-sm text-muted-ink">score</p>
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
