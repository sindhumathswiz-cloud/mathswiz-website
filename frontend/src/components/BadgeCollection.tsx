'use client';

import { useEffect, useState } from 'react';
import { Award, Star, Flame, Target, Trophy, BookOpen, Zap, Heart, Shield, Crown, Gem, Footprints, Sword, MessageCircle, Check } from 'lucide-react';

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  points: number;
  isEarned: boolean;
  earnedAt?: string;
}

export default function BadgeCollection() {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'earned' | 'available'>('all');

  useEffect(() => {
    fetch('/api/student/badges?type=all')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setBadges(data.badges);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const getIcon = (iconName: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      trophy: <Trophy className="w-6 h-6" />,
      star: <Star className="w-6 h-6" />,
      flame: <Flame className="w-6 h-6" />,
      target: <Target className="w-6 h-6" />,
      book: <BookOpen className="w-6 h-6" />,
      zap: <Zap className="w-6 h-6" />,
      heart: <Heart className="w-6 h-6" />,
      shield: <Shield className="w-6 h-6" />,
      crown: <Crown className="w-6 h-6" />,
      gem: <Gem className="w-6 h-6" />,
      award: <Award className="w-6 h-6" />,
      footprints: <Footprints className="w-6 h-6" />,
      sword: <Sword className="w-6 h-6" />,
      'message-circle': <MessageCircle className="w-6 h-6" />,
    };
    return iconMap[iconName] || <Award className="w-6 h-6" />;
  };

  // Matches BADGE_DEFINITIONS' stored category values (gamification.ts):
  // 'achievement' | 'milestone' | 'special'.
  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'achievement': return 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';
      case 'milestone': return 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300';
      case 'special': return 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300';
      default: return 'bg-surface-muted text-foreground';
    }
  };

  const filteredBadges = badges.filter(badge => {
    if (filter === 'earned') return badge.isEarned;
    if (filter === 'available') return !badge.isEarned;
    return true;
  });

  const earnedCount = badges.filter(b => b.isEarned).length;

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading badges">
        {[0, 1].map((i) => <div key={i} className="h-16 rounded-3xl bg-surface-muted motion-safe:animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-baseline gap-2">
        <span className="font-display text-3xl font-semibold text-foreground tabular-nums">{earnedCount}/{badges.length}</span>
        <span className="text-muted-ink">Badges Earned</span>
      </p>

      <div className="dashboard-tabs" role="group" aria-label="Show badges">
        {(['all', 'earned', 'available'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`dashboard-tab ${filter === f ? 'dashboard-tab-active' : ''}`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {filteredBadges.map((badge) => (
          <li
            key={badge.id}
            className={`relative rounded-3xl border p-4 text-center ${
              badge.isEarned
                ? 'border-border-subtle bg-surface shadow-[var(--shadow-card)]'
                : 'border-dashed border-border-subtle bg-surface-muted/50'
            }`}
          >
            <div
              className={`mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full ${
                badge.isEarned ? getCategoryColor(badge.category) : 'bg-surface-muted text-muted-ink'
              }`}
              aria-hidden="true"
            >
              {getIcon(badge.icon)}
            </div>
            <h4 className="truncate text-sm font-bold text-foreground">{badge.name}</h4>
            <p className="mt-1 line-clamp-2 text-sm text-muted-ink">{badge.description}</p>
            {badge.isEarned && badge.earnedAt && (
              <p className="mt-2 flex items-center justify-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />Earned {new Date(badge.earnedAt).toLocaleDateString()}
              </p>
            )}
            {!badge.isEarned && (
              <p className="mt-2 flex items-center justify-center gap-1 text-sm text-muted-ink">
                <Star className="h-3.5 w-3.5" aria-hidden="true" /> {badge.points} pts
              </p>
            )}
          </li>
        ))}
      </ul>

      {filteredBadges.length === 0 && (
        <div className="dashboard-empty">
          <Award className="mx-auto mb-2 h-8 w-8 text-muted-ink" aria-hidden="true" />
          <p>No badges to display</p>
        </div>
      )}
    </div>
  );
}
