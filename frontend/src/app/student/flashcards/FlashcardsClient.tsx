'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Layers, Loader2, Plus, Shuffle, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { readJsonResponse } from '@/lib/http-json';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG } from '../_components/screen';

type Card = { id: string; front: string; back: string; topic: string | null; updatedAt: string };

export default function FlashcardsClient() {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [topic, setTopic] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dueCount, setDueCount] = useState(0);

  const [failed, setFailed] = useState(false);

  const load = () => {
    setLoading(true);
    getJson('/api/student/flashcards/mine')
      .then((data) => { setCards(data.cards || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  const loadDueCount = () => {
    fetch('/api/student/flashcards/mine?mode=due')
      .then((response) => response.json())
      .then((data) => setDueCount(Array.isArray(data.cards) ? data.cards.length : 0))
      .catch(() => {});
  };

  useEffect(() => { load(); loadDueCount(); }, []);

  const create = async () => {
    if (!front.trim() || !back.trim() || saving) return;
    setSaving(true);
    try {
      const response = await fetch('/api/student/flashcards/mine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ front: front.trim(), back: back.trim(), topic: topic.trim() || undefined }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        toast.error(body?.error || 'Could not create flashcard');
        return;
      }
      setFront(''); setBack(''); setTopic(''); setShowForm(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    setDeletingId(id);
    try {
      const response = await fetch(`/api/student/flashcards/mine/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        toast.error('Could not delete flashcard');
        return;
      }
      setCards((prev) => prev.filter((c) => c.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="Flashcards"
        description="Your own quick-recall cards: formulas, definitions, anything."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
        actions={
          <>
            {dueCount > 0 && (
              <Link href="/student/flashcards/study?mode=due" className="app-secondary">
                <Clock className="h-4 w-4" aria-hidden="true" />Study due ({dueCount})
              </Link>
            )}
            {cards.length > 0 && (
              <Link href="/student/flashcards/study" className="app-secondary">
                <Shuffle className="h-4 w-4" aria-hidden="true" />Study
              </Link>
            )}
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              aria-expanded={showForm}
              aria-controls="new-flashcard"
              className="app-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />New card
            </button>
          </>
        }
      />

      {showForm && (
        <form
          id="new-flashcard"
          onSubmit={(e) => { e.preventDefault(); create(); }}
          className={`${PANEL} mb-6 space-y-3 p-5 sm:p-6`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">New flashcard</h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close new flashcard form"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-border-subtle"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <textarea
            value={front}
            onChange={(e) => setFront(e.target.value)}
            placeholder="Front (question / prompt)"
            aria-label="Front of the card"
            rows={2}
            className="app-field py-2"
          />
          <textarea
            value={back}
            onChange={(e) => setBack(e.target.value)}
            placeholder="Back (answer)"
            aria-label="Back of the card"
            rows={2}
            className="app-field py-2"
          />
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic (optional)"
            aria-label="Topic"
            className="app-field"
          />
          <button
            type="submit"
            disabled={saving || !front.trim() || !back.trim()}
            className="app-secondary"
          >
            {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-label="Saving" /> : 'Save card'}
          </button>
        </form>
      )}

      {loading ? (
        <RowsSkeleton rows={4} label="Loading flashcards" />
      ) : failed ? (
        <ErrorState message="Could not load your flashcards." onRetry={load} />
      ) : cards.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No flashcards yet"
          detail="Create your first one with New card."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <li key={card.id} className={`${PANEL} flex flex-col p-5`}>
              {card.topic && <span className={`${TAG} mb-2 self-start`}>{card.topic}</span>}
              <p className="font-bold text-foreground">{card.front}</p>
              <p className="mt-1 text-sm text-muted-ink">{card.back}</p>
              <button
                type="button"
                onClick={() => remove(card.id)}
                disabled={deletingId === card.id}
                className="mt-3 inline-flex min-h-10 items-center gap-1 self-start rounded-full px-1 text-sm font-bold text-rose-600 underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:text-rose-800 disabled:opacity-50 dark:text-rose-400"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
