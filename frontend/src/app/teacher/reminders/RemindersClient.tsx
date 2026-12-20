'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, Users } from 'lucide-react';
import { absenceText, classReminderText, feeReminderText, testReminderText, whatsappLink, whatsappNumber } from '@/lib/whatsapp';

type Person = { name: string; phone: string | null };
type Student = { id: string; name: string; phone: string | null; parents: Person[] };
type Data = {
  institute: string;
  classes: Array<{ id: string; batchName?: string; title: string; startTime: string; joinUrl: string | null }>;
  tests: Array<{ id: string; batchName?: string | null; title: string; deadline: string | null; homework: boolean }>;
  fees: Array<{ batchId: string; batchName?: string; student: Student; overdue: number; dueSoon: number; toConfirm: number; nextDueDate: string | null }>;
  feeTotals: Array<{ batchId: string; batchName: string; overdue: number; dueSoon: number; toConfirm: number; studentsWithFees: number; students: number }>;
  absences: Array<{ liveClass: { id: string; title: string; startTime: string }; batchName?: string; student: Student }>;
};

const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function SendButton({ text, phone, label }: { text: string; phone?: string | null; label: string }) {
  if (phone !== undefined && !whatsappNumber(phone)) return <span className="text-sm text-muted-ink">{label}: no mobile number</span>;
  return (
    <a href={whatsappLink(text, phone)} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-surface px-3 text-sm font-bold text-emerald-800 transition-colors duration-[var(--dur-micro)] hover:bg-emerald-50 active:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:text-emerald-300 dark:hover:bg-emerald-400/10">
      {phone === undefined ? <Users className="h-4 w-4" aria-hidden /> : <MessageCircle className="h-4 w-4" aria-hidden />}{label}
    </a>
  );
}

const PANEL = 'rounded-3xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]';

function Section({ title, empty, children, count }: { title: string; empty: string; count: number; children: React.ReactNode }) {
  return (
    <section className={PANEL}>
      <h2 className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-3 font-display text-xl font-semibold text-foreground">{title}<span className="rounded-full bg-surface-muted px-2.5 font-sans text-sm font-bold tabular-nums text-muted-ink">{count}</span></h2>
      {count === 0 ? <p className="px-5 py-4 text-sm text-muted-ink">{empty}</p> : <ul className="divide-y divide-border-subtle">{children}</ul>}
    </section>
  );
}

export default function RemindersClient() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => { fetch('/api/teacher/reminders').then((r) => r.json()).then(setData).catch(() => setData(null)); }, []);

  if (!data) return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8" aria-busy="true" aria-label="Loading reminders">
      <div className="h-10 w-72 rounded-xl bg-surface-muted motion-safe:animate-pulse" />
      {[0, 1, 2].map((i) => <div key={i} className={`${PANEL} h-40 motion-safe:animate-pulse`} />)}
    </div>
  );
  const totalOverdue = data.feeTotals.reduce((s, b) => s + b.overdue, 0);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header>
        <h1 className="font-display text-3xl font-semibold text-foreground">Reminders &amp; fees due</h1>
        <p className="mt-1 max-w-2xl text-muted-ink">
          Each button opens WhatsApp with the message written and the number filled in; you press send. Buttons with the <Users className="inline h-4 w-4" aria-label="group" /> mark let you pick the batch group.
        </p>
      </header>

      <section aria-labelledby="dues-title" className={`${PANEL} p-5`}>
        <h2 id="dues-title" className="font-display text-xl font-semibold text-foreground">Fees still due</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-border-subtle"><tr>
              <th scope="col" className="py-2 text-sm font-bold text-muted-ink">Batch</th>
              <th scope="col" className="py-2 text-right text-sm font-bold text-muted-ink">Overdue</th>
              <th scope="col" className="py-2 text-right text-sm font-bold text-muted-ink">Due in 7 days</th>
              <th scope="col" className="py-2 text-right text-sm font-bold text-muted-ink">To confirm (UPI)</th>
              <th scope="col" className="py-2 text-right text-sm font-bold text-muted-ink">Students with fees set</th>
            </tr></thead>
            <tbody className="divide-y divide-border-subtle tabular-nums">
              {data.feeTotals.map((b) => (
                <tr key={b.batchId}>
                  <th scope="row" className="py-2.5 font-bold text-foreground">{b.batchName}</th>
                  <td className={`py-2.5 text-right ${b.overdue ? 'font-bold text-rose-700 dark:text-rose-300' : 'text-muted-ink'}`}>{rupees(b.overdue)}</td>
                  <td className="py-2.5 text-right text-foreground">{rupees(b.dueSoon)}</td>
                  <td className="py-2.5 text-right text-foreground">{rupees(b.toConfirm)}</td>
                  <td className={`py-2.5 text-right ${b.studentsWithFees < b.students ? 'text-amber-800 dark:text-amber-200' : 'text-muted-ink'}`}>{b.studentsWithFees} of {b.students}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.feeTotals.some((b) => b.studentsWithFees < b.students) && (
          <p className="mt-3 text-sm text-amber-800 dark:text-amber-200">Some students have no fees set yet, so nothing can be due for them. Set fees in Fee Management.</p>
        )}
        {totalOverdue === 0 && data.fees.length === 0 && <p className="mt-3 text-sm text-muted-ink">Nothing overdue or due this week.</p>}
        <Link href="/teacher/dashboard?tab=Fee%20Management" className="mt-3 inline-flex min-h-10 items-center rounded-md text-sm font-bold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Open Fee Management to mark payments</Link>
      </section>

      <Section title="Fee reminders" count={data.fees.filter((f) => f.overdue > 0 || f.dueSoon > 0).length} empty="No student has a fee overdue or due this week.">
        {data.fees.filter((f) => f.overdue > 0 || f.dueSoon > 0).map((f) => {
          const overdue = f.overdue > 0;
          const text = feeReminderText({ studentName: f.student.name, amount: overdue ? f.overdue : f.dueSoon, dueDate: f.nextDueDate, overdue, institute: data.institute });
          return (
            <li key={`${f.batchId}-${f.student.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="font-bold text-foreground">{f.student.name}</p>
                <p className="text-sm text-muted-ink">{f.batchName}</p>
                <p className={`text-sm ${overdue ? 'font-bold text-rose-700 dark:text-rose-300' : 'text-muted-ink'}`}>{overdue ? `${rupees(f.overdue)} overdue` : `${rupees(f.dueSoon)} due soon`}{f.toConfirm ? `; ${rupees(f.toConfirm)} paid by UPI, to confirm` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {f.student.parents.map((p, i) => <SendButton key={i} text={text} phone={p.phone} label={p.name} />)}
                <SendButton text={text} phone={f.student.phone} label={f.student.name} />
              </div>
            </li>
          );
        })}
      </Section>

      <Section title="Classes in the next day and a half" count={data.classes.length} empty="No classes scheduled in the next 36 hours.">
        {data.classes.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div><p className="font-bold text-foreground">{c.title}</p><p className="text-sm text-muted-ink">{c.batchName}, {when(c.startTime)}</p></div>
            <SendButton text={classReminderText({ batchName: c.batchName ?? 'your batch', title: c.title, when: c.startTime, joinUrl: c.joinUrl })} label="Send to batch group" />
          </li>
        ))}
      </Section>

      <Section title="Tests and homework due in 3 days" count={data.tests.length} empty="Nothing due in the next 3 days.">
        {data.tests.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div><p className="font-bold text-foreground">{t.title}</p><p className="text-sm text-muted-ink">{t.homework ? 'Homework' : 'Test'} for {t.batchName}{t.deadline ? `, due ${when(t.deadline)}` : ''}</p></div>
            <SendButton text={testReminderText({ batchName: t.batchName ?? 'your batch', title: t.title, deadline: t.deadline, homework: t.homework })} label="Send to batch group" />
          </li>
        ))}
      </Section>

      <Section title="Absent today" count={data.absences.length} empty="Nobody marked absent today. Take attendance on the Attendance page.">
        {data.absences.map((a, i) => {
          const text = absenceText({ studentName: a.student.name, classTitle: a.liveClass.title, when: a.liveClass.startTime, institute: data.institute });
          return (
            <li key={i} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div><p className="font-bold text-foreground">{a.student.name}</p><p className="text-sm text-muted-ink">{a.liveClass.title}, {when(a.liveClass.startTime)}</p></div>
              <div className="flex flex-wrap gap-2">
                {a.student.parents.length ? a.student.parents.map((p, j) => <SendButton key={j} text={text} phone={p.phone} label={p.name} />) : <SendButton text={text} phone={a.student.phone} label={a.student.name} />}
              </div>
            </li>
          );
        })}
      </Section>
    </div>
  );
}
