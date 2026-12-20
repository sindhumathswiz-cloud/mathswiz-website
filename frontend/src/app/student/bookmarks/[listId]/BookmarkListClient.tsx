'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import MathRenderer from '@/components/MathRenderer';
import QuestionFigures from '@/components/QuestionFigures';
import { readJsonResponse } from '@/lib/http-json';
import { EmptyState, ErrorState, PANEL, RowsSkeleton, Screen, ScreenHeader, TAG } from '../../_components/screen';

type Item = {
  id: string;
  note: string | null;
  question: { id: string; content: string; topic: string | null; subject: string | null; difficulty: string };
};
type ListInfo = { id: string; name: string; description: string | null };

export default function BookmarkListClient({ listId }: { listId: string }) {
  const [list, setList] = useState<ListInfo | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [failed, setFailed] = useState(false);

  const load = () =>
    fetch(`/api/student/bookmarks/lists/${listId}/items`)
      .then(async (response) => {
        if (response.status === 404) { setNotFound(true); return; }
        if (!response.ok) throw new Error(`bookmark list answered ${response.status}`);
        const data = await response.json();
        setList(data.list);
        setItems(data.items || []);
        setFailed(false);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);
  const retry = () => { setLoading(true); void load(); };

  const remove = async (itemId: string) => {
    setRemovingId(itemId);
    try {
      const response = await fetch(`/api/student/bookmarks/items/${itemId}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = await readJsonResponse(response);
        toast.error(body?.error as string || 'Could not remove bookmark');
        return;
      }
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } finally {
      setRemovingId(null);
    }
  };

  const back = { href: '/student/bookmarks', label: 'All bookmark lists' };
  if (loading) return <Screen width="max-w-4xl"><RowsSkeleton rows={3} label="Loading bookmarks" /></Screen>;
  if (failed) return (
    <Screen width="max-w-4xl">
      <ScreenHeader title="Bookmarks" back={back} />
      <ErrorState message="Could not load this bookmark list." onRetry={retry} />
    </Screen>
  );
  if (notFound) return (
    <Screen width="max-w-4xl">
      <ScreenHeader title="Bookmarks" back={back} />
      <EmptyState icon={Bookmark} title="List not found." />
    </Screen>
  );

  return (
    <Screen width="max-w-4xl">
      <ScreenHeader title={list?.name} description={list?.description || undefined} back={back} />

        {items.length === 0 ? (
          <EmptyState icon={Bookmark} title="No questions in this list yet." action={<Link href="/student/practice" className="app-secondary">Practice Arena</Link>} />
        ) : (
          <ul className={`${PANEL} divide-y divide-border-subtle`}>
            {items.map((item) => (
              <li key={item.id} data-testid={`bookmark-item-${item.question.id}`} className="px-5 py-5 sm:px-6">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {item.question.topic && <span className={TAG}>{item.question.topic}</span>}
                  <span className={TAG}>{item.question.difficulty.charAt(0) + item.question.difficulty.slice(1).toLowerCase()}</span>
                </div>
                <div className="text-foreground"><MathRenderer content={item.question.content} /><QuestionFigures questionId={item.question.id} /></div>
                {item.note && <p className="mt-2 text-sm text-muted-ink">Your note: {item.note}</p>}
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  disabled={removingId === item.id}
                  className="mt-3 inline-flex min-h-10 items-center gap-1 rounded-full text-sm font-bold text-rose-600 underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:text-rose-800 disabled:opacity-50 dark:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />Remove
                </button>
              </li>
            ))}
          </ul>
        )}
    </Screen>
  );
}
