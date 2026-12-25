import Link from 'next/link';
import type { Standing } from '@/lib/student-standing';
import { PANEL, LABEL } from '../_components/screen';

function Topics({ items, empty }: { items: Standing['needsWork']; empty: string }) {
    if (items.length === 0) return <p className="mt-2 text-sm text-muted-ink">{empty}</p>;
    return (
        <ul className="mt-2 space-y-1.5">
            {items.map((t) => (
                <li key={t.topic} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 font-bold text-foreground">{t.topic}</span>
                    <span className="shrink-0 text-sm text-muted-ink tabular-nums">{t.masteryScore}%</span>
                </li>
            ))}
        </ul>
    );
}

// The student's standing in one card: what needs work, what is secure, this week, and the one next step.
export default function WhereYouStand({ standing }: { standing: Standing }) {
    const { next, week } = standing;
    const step = next.kind === 'mistakes'
        ? { text: `${next.count} mistake${next.count === 1 ? ' is' : 's are'} due for review.`, href: '/student/practice?mode=mistakes', cta: 'Review mistakes' }
        : next.kind === 'topic'
            ? { text: `Practise ${next.topic}, your weakest topic.`, href: '/student/practice?mode=smart', cta: 'Start Smart Practice' }
            : { text: standing.topicsCount ? 'Every topic you have practised is secure. Try a new chapter.' : 'Answer a few practice questions and this card fills in.', href: '/student/practice', cta: 'Start practice' };

    return (
        <section aria-labelledby="standing-heading" className={`${PANEL} mb-8 overflow-hidden`}>
            <header className="border-b border-border-subtle px-5 py-4 sm:px-6">
                <h2 id="standing-heading" className="font-display text-2xl font-semibold text-foreground">Where you stand</h2>
                <p className="mt-1 text-sm text-muted-ink">From your practice and tests. A topic is secure at 70% mastery.</p>
            </header>
            <div className="grid gap-px bg-border-subtle sm:grid-cols-2 lg:grid-cols-4">
                <div className="bg-surface px-5 py-4 sm:px-6">
                    <h3 className={LABEL}>Needs the most work</h3>
                    <Topics items={standing.needsWork} empty="Nothing below 70% right now." />
                </div>
                <div className="bg-surface px-5 py-4 sm:px-6">
                    <h3 className={LABEL}>Going well</h3>
                    <Topics items={standing.goingWell} empty="No topic has reached 70% yet." />
                </div>
                <div className="bg-surface px-5 py-4 sm:px-6">
                    <h3 className={LABEL}>This week</h3>
                    <p className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">{week.answered}</p>
                    <p className="text-sm text-muted-ink tabular-nums">questions answered, {week.correct} correct</p>
                    <p className="mt-3 text-sm text-muted-ink tabular-nums"><b className="text-foreground">{standing.secureCount} of {standing.topicsCount}</b> topics secure</p>
                </div>
                <div className="bg-surface px-5 py-4 sm:px-6">
                    <h3 className={LABEL}>Next step</h3>
                    <p className="mt-2 font-bold text-foreground">{step.text}</p>
                    <Link href={step.href} className="app-primary mt-3">{step.cta}</Link>
                </div>
            </div>
        </section>
    );
}
