'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Layers, Loader2, Plus, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import MathRenderer from '@/components/MathRenderer';
import { spaceMathBoundaries } from '@/lib/revision-content';
import type { RevisionSheet } from '@/lib/student-revision';
import { PANEL, Screen, TEXT_LINK } from '../../_components/screen';

export default function RevisionSheetClient({ sheet }: { sheet: RevisionSheet }) {
  const [added, setAdded] = useState<Set<string>>(() => new Set(sheet.groups.flatMap((group) => group.items.filter((item) => item.inFlashcards).map((item) => item.id))));
  const [busy, setBusy] = useState<string | null>(null);

  async function addToFlashcards(itemIds?: string[]) {
    setBusy(itemIds?.[0] ?? 'all');
    try {
      const response = await fetch(`/api/student/revision/${sheet.chapter.id}/flashcards`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(itemIds ? { itemIds } : {}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not add flashcards');
      const ids = itemIds ?? sheet.groups.flatMap((group) => group.items.map((item) => item.id));
      setAdded((previous) => new Set([...previous, ...ids]));
      toast.success(data.added > 0 ? `${data.added} flashcard${data.added === 1 ? '' : 's'} added to your deck` : 'Already in your flashcards');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not add flashcards');
    } finally {
      setBusy(null);
    }
  }

  const allAdded = added.size >= sheet.total;

  return (
    <Screen width="max-w-3xl" className="print:p-0">
      <style>{`@media print { aside, nav, .no-print { display: none !important; } .sheet-group { break-inside: avoid-page; } .sheet-item { break-inside: avoid; } }`}</style>
        <Link href="/student/revision" className={`no-print mb-4 inline-flex min-h-11 items-center gap-2 text-sm ${TEXT_LINK}`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />All revision sheets
        </Link>

        <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-semibold text-foreground">{sheet.chapter.chapterNumber ? `${sheet.chapter.chapterNumber}. ` : ''}{sheet.chapter.name}</h1>
            <p className="mt-1 text-muted-ink">{sheet.chapter.bookTitle}: {sheet.total} item{sheet.total === 1 ? '' : 's'} to revise, in the book&apos;s own words.</p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="app-secondary">
              <Printer className="h-4 w-4" aria-hidden="true" /> Print
            </button>
            <button type="button" disabled={busy !== null || allAdded} onClick={() => void addToFlashcards()} className="app-primary">
              {busy === 'all' ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : allAdded ? <Check className="h-4 w-4" aria-hidden="true" /> : <Layers className="h-4 w-4" aria-hidden="true" />}
              {allAdded ? 'All in your flashcards' : 'Make flashcards of all'}
            </button>
            {added.size > 0 && (
              <Link href="/student/flashcards/study" className="app-secondary">
                Study flashcards
              </Link>
            )}
          </div>
        </header>

        <div className="space-y-8">
          {sheet.groups.map((group) => (
            <section key={group.kind} className="sheet-group">
              <h2 className="mb-3 font-display text-2xl font-semibold text-foreground">{group.label}</h2>
              <ul className={`${PANEL} divide-y divide-border-subtle print:border-0 print:shadow-none`}>
                {group.items.map((item) => (
                  <li key={item.id} className="sheet-item px-5 py-4 sm:px-6">
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <h3 className="font-bold text-foreground">{item.title}</h3>
                      <div className="no-print flex shrink-0 items-center gap-3">
                        <span className="text-sm text-muted-ink">p. {item.sourcePage}</span>
                        {added.has(item.id) ? (
                          <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-400"><Check className="h-4 w-4" aria-hidden="true" /> flashcard</span>
                        ) : (
                          <button type="button" disabled={busy !== null} onClick={() => void addToFlashcards([item.id])} className={`inline-flex min-h-10 items-center gap-1 rounded-full text-sm ${TEXT_LINK} active:opacity-80 disabled:opacity-50`}>
                            {busy === item.id ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />} flashcard
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-foreground"><MathRenderer content={spaceMathBoundaries(item.body)} /></div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
    </Screen>
  );
}
