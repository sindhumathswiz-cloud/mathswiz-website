'use client';

import Link from 'next/link';
import { Printer } from 'lucide-react';

const TEXT_LINK = 'rounded-md text-sm font-bold text-brand underline underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:text-brand-deep active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** Screen-only bar above the paper: print it, or switch between the student copy and the answer key. */
export default function PrintControls({ testId, withKey }: { testId: string; withKey: boolean }) {
  return (
    <div className="no-print mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-3xl border border-border-subtle bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
      <button type="button" onClick={() => window.print()} className="app-primary">
        <Printer className="h-4 w-4" aria-hidden /> Print
      </button>
      {withKey ? (
        <Link href={`/teacher/tests/${testId}/print`} className={TEXT_LINK}>Show the student copy (no answers)</Link>
      ) : (
        <Link href={`/teacher/tests/${testId}/print?key=1`} className={TEXT_LINK}>Add the answer key (teacher copy)</Link>
      )}
      <Link href="/teacher/tests" className="ml-auto rounded-md text-sm font-bold text-muted-ink underline underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:text-foreground active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Back to tests</Link>
      <p className="w-full text-sm text-muted-ink">In the print dialog choose A4 and turn off headers and footers. The student copy never includes answers.</p>
    </div>
  );
}
