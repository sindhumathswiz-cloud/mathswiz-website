'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronRight, Loader2, Send, ToggleLeft, ToggleRight, Users } from 'lucide-react';

type Batch = { id: string; name: string };
type StudentLite = { id: string; firstName: string | null; lastName: string | null };
type Assignment = {
  id: string;
  kind: 'TEST' | 'HOMEWORK';
  batchId: string | null;
  studentId: string | null;
  scheduledFor: string | null;
  deadline: string | null;
  maxAttempts: number;
  instructions: string | null;
  createdAt: string;
  batch: { id: string; name: string } | null;
  student: { id: string; firstName: string | null; lastName: string | null } | null;
};

export default function TestAssignPage() {
  const params = useParams<{ testId: string }>();
  const testId = params.testId;

  const [isPublished, setIsPublished] = useState<boolean | null>(null);
  const [togglingPublish, setTogglingPublish] = useState(false);

  const [batches, setBatches] = useState<Batch[]>([]);
  const [targetMode, setTargetMode] = useState<'batch' | 'students'>('batch');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [batchStudents, setBatchStudents] = useState<StudentLite[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [kind, setKind] = useState<'TEST' | 'HOMEWORK'>('TEST');
  const [scheduledFor, setScheduledFor] = useState('');
  const [deadline, setDeadline] = useState('');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [instructions, setInstructions] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);

  useEffect(() => {
    fetch('/api/teacher/tests/list')
      .then((r) => r.json())
      .then((data) => {
        const test = (data.tests || []).find((t: any) => t.id === testId);
        if (test) setIsPublished(test.isPublished);
      });
    fetch('/api/teacher/batches')
      .then((r) => r.json())
      .then((data) => setBatches(Array.isArray(data) ? data : []));
    loadAssignments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testId]);

  useEffect(() => {
    if (!selectedBatchId) { setBatchStudents([]); return; }
    fetch(`/api/teacher/mastery?batchId=${selectedBatchId}`)
      .then((r) => r.json())
      .then((data) => setBatchStudents(data.students || []))
      .catch(() => setBatchStudents([]));
  }, [selectedBatchId]);

  const loadAssignments = () => {
    setLoadingAssignments(true);
    fetch(`/api/teacher/tests/assign?testId=${testId}`)
      .then((r) => r.json())
      .then((data) => setAssignments(data.assignments || []))
      .finally(() => setLoadingAssignments(false));
  };

  const togglePublish = async () => {
    if (isPublished === null) return;
    setTogglingPublish(true);
    try {
      const res = await fetch(`/api/teacher/tests/${testId}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !isPublished }),
      });
      const data = await res.json();
      if (res.ok) setIsPublished(data.isPublished);
      else alert(data.error || 'Could not update publish status');
    } finally {
      setTogglingPublish(false);
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const submitAssignment = async () => {
    if (!isPublished) { alert('Publish the test before assigning it.'); return; }
    const targets: { batchId?: string; studentId?: string }[] =
      targetMode === 'batch'
        ? (selectedBatchId ? [{ batchId: selectedBatchId }] : [])
        : selectedStudentIds.map((studentId) => ({ studentId }));

    if (targets.length === 0) {
      alert(targetMode === 'batch' ? 'Select a batch first.' : 'Select at least one student.');
      return;
    }

    setAssigning(true);
    try {
      // "Groups" = one already-tested assign call per selected student,
      // looped client-side -- no new grouping model, classroom-scale count.
      for (const target of targets) {
        const res = await fetch('/api/teacher/tests/assign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testId,
            ...target,
            kind,
            scheduledFor: scheduledFor || undefined,
            deadline: deadline || undefined,
            maxAttempts: parseInt(maxAttempts, 10) || 1,
            instructions: instructions || undefined,
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          alert(data.error || 'One or more assignments failed.');
        }
      }
      setSelectedStudentIds([]);
      loadAssignments();
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div>
        <div>
          <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-sm font-bold text-muted-ink">
            <Link href="/teacher/tests" className="rounded-md text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Test Ledger</Link>
            <ChevronRight className="h-4 w-4" aria-hidden />
            <span className="text-foreground">Publish &amp; Assign</span>
          </nav>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-3xl font-semibold text-foreground">Publish &amp; Assign</h1>
            <button
              type="button"
              onClick={togglePublish}
              disabled={togglingPublish || isPublished === null}
              aria-pressed={Boolean(isPublished)}
              className={`app-secondary ${isPublished ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300' : ''}`}
            >
              {togglingPublish ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : isPublished ? <ToggleRight className="h-4 w-4" aria-hidden /> : <ToggleLeft className="h-4 w-4" aria-hidden />}
              {isPublished ? 'Published' : 'Unpublished — click to publish'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-foreground">Assign to</h2>

          <div className="dashboard-tabs mb-4" role="group" aria-label="Assign to">
            <button type="button" aria-pressed={targetMode === 'batch'} onClick={() => setTargetMode('batch')} className={`dashboard-tab active:bg-border-subtle ${targetMode === 'batch' ? 'dashboard-tab-active' : ''}`}>Whole batch</button>
            <button type="button" aria-pressed={targetMode === 'students'} onClick={() => setTargetMode('students')} className={`dashboard-tab active:bg-border-subtle ${targetMode === 'students' ? 'dashboard-tab-active' : ''}`}>Individual students</button>
          </div>

          <label className="mb-1.5 block text-sm font-bold text-foreground">Batch</label>
          <select data-testid="assign-batch-select" value={selectedBatchId} onChange={(e) => setSelectedBatchId(e.target.value)} className="app-field mb-4">
            <option value="">Select a batch…</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>

          {targetMode === 'students' && (
            <div className="mb-4 max-h-48 divide-y divide-border-subtle overflow-y-auto rounded-2xl border border-border-subtle">
              {batchStudents.length === 0 ? (
                <p className="p-3 text-sm text-muted-ink">Select a batch above to see its students.</p>
              ) : batchStudents.map((s) => (
                <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm font-bold text-foreground transition-colors duration-[var(--dur-micro)] hover:bg-surface-muted">
                  <input type="checkbox" checked={selectedStudentIds.includes(s.id)} onChange={() => toggleStudent(s.id)} className="h-4 w-4 accent-[var(--brand)]" />
                  {s.firstName} {s.lastName}
                </label>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-foreground">Kind</label>
              <select value={kind} onChange={(e) => setKind(e.target.value as 'TEST' | 'HOMEWORK')} className="app-field">
                <option value="TEST">Test</option>
                <option value="HOMEWORK">Homework</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-foreground">Max attempts</label>
              <input type="number" min={1} max={10} value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} className="app-field" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-foreground">Opens</label>
              <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} className="app-field" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-foreground">Deadline</label>
              <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="app-field" />
            </div>
          </div>

          <label className="mb-1.5 block text-sm font-bold text-foreground">Instructions</label>
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={2} className="app-field mb-4" placeholder="Optional instructions for students…" />

          <button type="button" onClick={submitAssignment} disabled={assigning} className="app-primary w-full">
            {assigning ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />} Assign
          </button>
        </div>

        <div className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-foreground">Existing assignments</h2>
          {loadingAssignments ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading assignments">{[0, 1].map(i => <div key={i} className="h-14 rounded-2xl bg-surface-muted motion-safe:animate-pulse" />)}</div>
          ) : assignments.length === 0 ? (
            <p className="text-sm text-muted-ink">Not assigned to anyone yet.</p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {assignments.map((a) => (
                <li key={a.id} className="py-3 text-sm first:pt-0 last:pb-0">
                  <p className="font-bold text-foreground">
                    {a.batch ? a.batch.name : `${a.student?.firstName} ${a.student?.lastName}`}
                    <span className="ml-2 rounded-full bg-surface-muted px-2 py-0.5 text-sm font-bold text-foreground">{a.kind ? a.kind.charAt(0) + a.kind.slice(1).toLowerCase() : a.kind}</span>
                  </p>
                  <p className="mt-0.5 text-sm text-muted-ink">
                    {a.deadline ? `Due ${new Date(a.deadline).toLocaleString('en-IN')}` : 'No deadline'}, {a.maxAttempts} attempt{a.maxAttempts === 1 ? '' : 's'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
