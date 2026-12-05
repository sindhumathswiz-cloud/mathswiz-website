'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, Loader2, MessageCircle, Users } from 'lucide-react';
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
  if (phone !== undefined && !whatsappNumber(phone)) return <span className="text-xs text-slate-500">{label}: no mobile number</span>;
  return (
    <a href={whatsappLink(text, phone)} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700">
      {phone === undefined ? <Users className="h-3.5 w-3.5" /> : <MessageCircle className="h-3.5 w-3.5" />}{label}
    </a>
  );
}

function Section({ title, empty, children, count }: { title: string; empty: string; count: number; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-white dark:border-white/10 dark:bg-surface">
      <h2 className="flex items-center justify-between border-b px-5 py-3 text-sm font-black text-slate-900 dark:border-white/10 dark:text-white">{title}<span className="rounded-full bg-slate-100 px-2 text-xs text-slate-600 dark:bg-white/10 dark:text-slate-300">{count}</span></h2>
      {count === 0 ? <p className="px-5 py-4 text-sm text-slate-500 dark:text-slate-400">{empty}</p> : <ul className="divide-y dark:divide-white/5">{children}</ul>}
    </section>
  );
}

export default function RemindersClient() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => { fetch('/api/teacher/reminders').then((r) => r.json()).then(setData).catch(() => setData(null)); }, []);

  if (!data) return <main className="p-10"><Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" /></main>;
  const totalOverdue = data.feeTotals.reduce((s, b) => s + b.overdue, 0);

  return (
    <main className="min-h-screen bg-slate-50 p-4 dark:bg-background sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-start gap-3">
          <BellRing className="mt-1 h-9 w-9 shrink-0 text-indigo-600 dark:text-brand" />
          <div>
            <h1 className="font-display text-3xl font-black text-slate-900 dark:text-white">Reminders &amp; fees due</h1>
            <p className="max-w-2xl text-slate-600 dark:text-slate-400">
              Each button opens WhatsApp with the message written and the number filled in; you press send. <Users className="inline h-4 w-4" /> buttons let you pick the batch group.
            </p>
          </div>
        </div>

        <section aria-labelledby="dues-title" className="rounded-2xl border bg-white p-5 dark:border-white/10 dark:bg-surface">
          <h2 id="dues-title" className="text-sm font-black text-slate-900 dark:text-white">Fees still due</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs uppercase tracking-widest text-slate-500"><tr><th className="py-2">Batch</th><th className="py-2 text-right">Overdue</th><th className="py-2 text-right">Due in 7 days</th><th className="py-2 text-right">To confirm (UPI)</th><th className="py-2 text-right">Students with fees set</th></tr></thead>
              <tbody className="divide-y tabular-nums dark:divide-white/5">
                {data.feeTotals.map((b) => (
                  <tr key={b.batchId}>
                    <td className="py-2 font-bold text-slate-900 dark:text-white">{b.batchName}</td>
                    <td className={`py-2 text-right ${b.overdue ? 'font-black text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>{rupees(b.overdue)}</td>
                    <td className="py-2 text-right text-slate-700 dark:text-slate-300">{rupees(b.dueSoon)}</td>
                    <td className="py-2 text-right text-slate-700 dark:text-slate-300">{rupees(b.toConfirm)}</td>
                    <td className={`py-2 text-right ${b.studentsWithFees < b.students ? 'text-amber-700 dark:text-accent-warm' : 'text-slate-500'}`}>{b.studentsWithFees} of {b.students}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.feeTotals.some((b) => b.studentsWithFees < b.students) && (
            <p className="mt-3 text-xs text-amber-700 dark:text-accent-warm">Some students have no fees set yet, so nothing can be due for them. Set fees in Fee Management.</p>
          )}
          {totalOverdue === 0 && data.fees.length === 0 && <p className="mt-3 text-sm text-slate-500">Nothing overdue or due this week.</p>}
          <Link href="/teacher/dashboard?tab=Fee%20Management" className="mt-3 inline-block text-sm font-bold text-indigo-700 underline dark:text-brand">Open Fee Management to mark payments</Link>
        </section>

        <Section title="Fee reminders" count={data.fees.filter((f) => f.overdue > 0 || f.dueSoon > 0).length} empty="No student has a fee overdue or due this week.">
          {data.fees.filter((f) => f.overdue > 0 || f.dueSoon > 0).map((f) => {
            const overdue = f.overdue > 0;
            const text = feeReminderText({ studentName: f.student.name, amount: overdue ? f.overdue : f.dueSoon, dueDate: f.nextDueDate, overdue, institute: data.institute });
            return (
              <li key={`${f.batchId}-${f.student.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{f.student.name} <span className="text-xs font-normal text-slate-500">· {f.batchName}</span></p>
                  <p className={`text-sm ${overdue ? 'font-bold text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>{overdue ? `${rupees(f.overdue)} overdue` : `${rupees(f.dueSoon)} due soon`}{f.toConfirm ? ` · ${rupees(f.toConfirm)} paid by UPI, to confirm` : ''}</p>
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
              <div><p className="font-bold text-slate-900 dark:text-white">{c.title}</p><p className="text-xs text-slate-500">{c.batchName} · {when(c.startTime)}</p></div>
              <SendButton text={classReminderText({ batchName: c.batchName ?? 'your batch', title: c.title, when: c.startTime, joinUrl: c.joinUrl })} label="Send to batch group" />
            </li>
          ))}
        </Section>

        <Section title="Tests and homework due in 3 days" count={data.tests.length} empty="Nothing due in the next 3 days.">
          {data.tests.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div><p className="font-bold text-slate-900 dark:text-white">{t.title}</p><p className="text-xs text-slate-500">{t.batchName} · {t.homework ? 'Homework' : 'Test'}{t.deadline ? ` · due ${when(t.deadline)}` : ''}</p></div>
              <SendButton text={testReminderText({ batchName: t.batchName ?? 'your batch', title: t.title, deadline: t.deadline, homework: t.homework })} label="Send to batch group" />
            </li>
          ))}
        </Section>

        <Section title="Absent today" count={data.absences.length} empty="Nobody marked absent today. Take attendance on the Attendance page.">
          {data.absences.map((a, i) => {
            const text = absenceText({ studentName: a.student.name, classTitle: a.liveClass.title, when: a.liveClass.startTime, institute: data.institute });
            return (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div><p className="font-bold text-slate-900 dark:text-white">{a.student.name}</p><p className="text-xs text-slate-500">{a.liveClass.title} · {when(a.liveClass.startTime)}</p></div>
                <div className="flex flex-wrap gap-2">
                  {a.student.parents.length ? a.student.parents.map((p, j) => <SendButton key={j} text={text} phone={p.phone} label={p.name} />) : <SendButton text={text} phone={a.student.phone} label={a.student.name} />}
                </div>
              </li>
            );
          })}
        </Section>
      </div>
    </main>
  );
}
