'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Loader2, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { readJsonResponse } from '@/lib/http-json';
import { EmptyState, ErrorState, getJson, PANEL, RowsSkeleton, Screen, ScreenHeader } from '../_components/screen';

type ListRow = { id: string; name: string; description: string | null; updatedAt: string; _count: { items: number } };

export default function BookmarksClient() {
  const [lists, setLists] = useState<ListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const [failed, setFailed] = useState(false);

  const load = () => {
    setLoading(true);
    getJson('/api/student/bookmarks/lists')
      .then((data) => { setLists(data.lists || []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const createList = async () => {
    if (!name.trim() || creating) return;
    setCreating(true);
    try {
      const response = await fetch('/api/student/bookmarks/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      const body = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) {
        toast.error(body?.error || 'Could not create list');
        return;
      }
      setName('');
      setShowForm(false);
      load();
    } finally {
      setCreating(false);
    }
  };

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader
        title="Bookmarks"
        description="Personal revision lists you've saved questions into."
        back={{ href: '/student/dashboard', label: 'Student dashboard' }}
        actions={
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            aria-expanded={showForm}
            aria-controls="new-bookmark-list"
            className="app-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />New list
          </button>
        }
      />

        {showForm && (
          <form
            id="new-bookmark-list"
            onSubmit={(e) => { e.preventDefault(); createList(); }}
            className={`${PANEL} mb-6 flex flex-wrap items-center gap-3 p-4`}
          >
            <label htmlFor="bookmark-list-name" className="sr-only">List name</label>
            <input
              id="bookmark-list-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Weak spots before Unit Test 3"
              className="app-field min-w-0 flex-1"
            />
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="app-secondary"
            >
              {creating ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-label="Creating" /> : 'Create'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close new list form"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-border-subtle"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        )}

        {loading ? (
          <RowsSkeleton rows={3} label="Loading bookmark lists" />
        ) : failed ? (
          <ErrorState message="Could not load your bookmark lists." onRetry={load} />
        ) : lists.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No bookmark lists yet"
            detail="Save a question from Practice Arena, or create a list with New list."
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {lists.map((list) => (
              <li key={list.id}>
                <Link
                  data-testid={`bookmark-list-${list.id}`}
                  href={`/student/bookmarks/${list.id}`}
                  className={`${PANEL} flex h-full flex-col p-5 transition-[border-color,background-color] duration-[var(--dur-micro)] hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-muted`}
                >
                  <span className="text-lg font-bold text-foreground">{list.name}</span>
                  {list.description && <span className="mt-1 text-sm text-muted-ink">{list.description}</span>}
                  <span className="mt-2 text-sm font-bold text-muted-ink">{list._count.items} question{list._count.items === 1 ? '' : 's'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </Screen>
  );
}
