'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Plus, FileText, FileUp, Clock, BookOpen, Loader2, ChevronRight, Layers, Copy, Printer } from 'lucide-react';

type TestSummary = {
  id: string;
  title: string;
  description?: string;
  mode: string;
  duration: number;
  totalMarks: number;
  isPublished: boolean;
  templateType: string | null;
  createdAt: string;
  sectionCount: number;
  questionCount: number;
};

const TEMPLATE_LABELS: Record<string, string> = {
  WORKSHEET: 'Worksheet',
  REVISION_PACK: 'Revision Pack',
  MOCK_EXAM: 'Mock Exam',
  HOMEWORK_TEMPLATE: 'Homework Template',
};

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';
const ICON_BTN = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-muted-ink transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted hover:text-foreground active:bg-border-subtle disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const CHIP = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-bold';
const sentence = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');

export default function TeacherTestsLedger() {
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [view, setView] = useState<'live' | 'templates'>('live');
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  useEffect(() => {
    fetchTests();
  }, []);

  const fetchTests = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/teacher/tests/list');
      const data = await res.json();
      setTests(data.tests || []);
    } catch (err) {
      console.error('Failed to load tests:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const duplicateTest = async (id: string) => {
    setDuplicatingId(id);
    try {
      const res = await fetch(`/api/teacher/tests/${id}/duplicate`, { method: 'POST' });
      if (res.ok) {
        await fetchTests();
      } else {
        const data = await res.json();
        alert(data.error || 'Could not duplicate test');
      }
    } finally {
      setDuplicatingId(null);
    }
  };

  const visibleTests = tests.filter(t => (view === 'templates' ? !!t.templateType : !t.templateType));
  const totalQuestions = tests.reduce((sum, t) => sum + t.questionCount, 0);
  const totalMarks = tests.reduce((sum, t) => sum + t.totalMarks, 0);
  const published = tests.filter(t => t.isPublished).length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-sm font-bold text-muted-ink">
        <Link href="/teacher/dashboard" className="rounded-md text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Dashboard</Link>
        <ChevronRight className="h-4 w-4" aria-hidden />
        <span className="text-foreground">Test Ledger</span>
      </nav>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">Test & Exam Ledger</h1>
          <p className="mt-1 text-muted-ink">Manage all your assembled tests and assignments.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/teacher/tests/from-pdf" className="app-secondary">
            <FileUp className="h-4 w-4" aria-hidden /> Test from a PDF
          </Link>
          <Link href="/teacher/tests/create" className="app-primary">
            <Plus className="h-4 w-4" aria-hidden /> Create New Test
          </Link>
        </div>
      </header>

      {/* The ledger's four figures, read in one line rather than four decorated cards */}
      <dl className={`${PANEL} mb-6 grid grid-cols-2 gap-5 p-5 sm:p-6 md:grid-cols-4`}>
        {[
          { label: 'Total Tests', value: tests.length },
          { label: 'Published', value: published },
          { label: 'Total Questions', value: totalQuestions },
          { label: 'Total Marks', value: totalMarks },
        ].map(card => (
          <div key={card.label}>
            <dt className="text-sm font-bold text-muted-ink">{card.label}</dt>
            <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-foreground">{isLoading ? <span className="inline-block h-8 w-12 rounded-lg bg-surface-muted" aria-label="Loading" /> : card.value}</dd>
          </div>
        ))}
      </dl>

      {/* Live vs. Template view toggle */}
      <div className="dashboard-tabs mb-6 w-auto max-w-full sm:inline-flex" role="group" aria-label="Which tests to show">
        <button type="button" aria-pressed={view === 'live'} onClick={() => setView('live')} className={`dashboard-tab active:bg-border-subtle ${view === 'live' ? 'dashboard-tab-active' : ''}`}>
          Live tests &amp; homework
        </button>
        <button type="button" aria-pressed={view === 'templates'} onClick={() => setView('templates')} className={`dashboard-tab active:bg-border-subtle ${view === 'templates' ? 'dashboard-tab-active' : ''}`}>
          Reusable templates
        </button>
      </div>

      {/* Test List */}
      {isLoading ? (
        <ul className={`${PANEL} divide-y divide-border-subtle`} aria-busy="true" aria-label="Loading tests">
          {[0, 1, 2].map(i => (
            <li key={i} className="flex flex-col gap-3 px-5 py-5 motion-safe:animate-pulse">
              <span className="h-5 w-2/5 rounded-lg bg-surface-muted" />
              <span className="h-4 w-3/5 rounded-lg bg-surface-muted" />
            </li>
          ))}
        </ul>
      ) : visibleTests.length === 0 ? (
        <div className="dashboard-empty">
          <FileText className="mx-auto mb-3 h-8 w-8" aria-hidden />
          <p className="text-lg font-bold text-foreground">{view === 'templates' ? 'No reusable templates yet' : 'No tests yet'}</p>
          <p className="mx-auto mb-6 mt-1 max-w-md">{view === 'templates' ? 'Save a test as a template (Worksheet, Revision Pack, Mock Exam, or Homework Template) to see it here.' : 'Create your first test using the Test Creator Studio.'}</p>
          <Link href="/teacher/tests/create" className="app-secondary">
            <Plus className="h-4 w-4" aria-hidden /> Create a Test
          </Link>
        </div>
      ) : (
        <ul className={`${PANEL} divide-y divide-border-subtle`}>
          {visibleTests.map(test => (
            <li key={test.id} data-testid={`test-card-${test.id}`} className="grid gap-4 px-5 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className={`${CHIP} ${test.mode === 'STRICT' ? 'bg-red-100 text-red-800 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'}`}>
                    {sentence(test.mode)}
                  </span>
                  {test.templateType && (
                    <span className={`${CHIP} bg-surface-muted text-foreground`}>
                      {TEMPLATE_LABELS[test.templateType] || test.templateType}
                    </span>
                  )}
                  {test.isPublished && (
                    <span className={`${CHIP} bg-indigo-50 text-brand dark:bg-brand/15`}>
                      Published
                    </span>
                  )}
                  <span className="text-sm text-muted-ink">
                    {new Date(test.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </div>

                <h3 className="font-display text-lg font-semibold leading-tight text-foreground">{test.title}</h3>
                {test.description && (
                  <p className="mt-1 line-clamp-2 max-w-prose text-sm text-muted-ink">{test.description}</p>
                )}

                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold tabular-nums text-muted-ink">
                  <span className="flex items-center gap-1"><Layers className="h-4 w-4" aria-hidden />{test.sectionCount} sections</span>
                  <span className="flex items-center gap-1"><BookOpen className="h-4 w-4" aria-hidden />{test.questionCount} Qs</span>
                  <span className="flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden />{test.duration} mins</span>
                  <span className="text-foreground">{test.totalMarks} marks</span>
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/teacher/tests/${test.id}/assign`}
                  className="app-secondary min-h-10 flex-1 px-4 md:flex-none"
                >
                  Publish &amp; Assign
                </Link>
                <Link
                  href={`/teacher/tests/${test.id}/print`}
                  title="Print the question paper"
                  aria-label={`Print ${test.title}`}
                  className={ICON_BTN}
                >
                  <Printer className="h-4 w-4" aria-hidden />
                </Link>
                <button
                  type="button"
                  onClick={() => duplicateTest(test.id)}
                  disabled={duplicatingId === test.id}
                  title="Duplicate as a new, independent test"
                  aria-label={`Duplicate ${test.title}`}
                  className={ICON_BTN}
                >
                  {duplicatingId === test.id ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
