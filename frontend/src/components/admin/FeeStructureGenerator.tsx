'use client';
/* Hallmark · redesign: restyle · shape: app panel · theme: Hum (locked in design.md) · scope: app · fee plan builder */
// Builds a fee plan (a name and its installments, each due some days after joining) and saves it to
// /api/admin/fee-structures. Used on the admin and teacher dashboards, above the fee ledger.

import React, { useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface Installment {
    amount: number;
    description: string;
    dueOffsetDays: number;
}

const FIRST: Installment = { amount: 0, description: 'First Installment (Admission)', dueOffsetDays: 0 };
const rupees = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export const FeeStructureGenerator = () => {
    const uid = useId();
    const [name, setName] = useState('');
    const [installments, setInstallments] = useState<Installment[]>([FIRST]);
    const [saving, setSaving] = useState(false);
    const totalAmount = installments.reduce((sum, inst) => sum + Number(inst.amount || 0), 0);

    const addInstallment = () => {
        setInstallments([...installments, { amount: 0, description: `Installment ${installments.length + 1}`, dueOffsetDays: 30 * installments.length }]);
    };

    const removeInstallment = (index: number) => {
        setInstallments(installments.filter((_, i) => i !== index));
    };

    const updateInstallment = (index: number, field: keyof Installment, value: string | number) => {
        setInstallments(installments.map((inst, i) => (i === index ? { ...inst, [field]: value } : inst)));
    };

    const handleSave = async () => {
        if (!name.trim()) return toast.error('Give the fee plan a name first.');
        if (totalAmount <= 0) return toast.error('Add an amount to at least one installment.');

        setSaving(true);
        try {
            const res = await fetch('/api/admin/fee-structures', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name.trim(), totalAmount, installments }),
            });
            if (!res.ok) throw new Error(String(res.status));
            toast.success(`Saved the fee plan "${name.trim()}".`);
            setName('');
            setInstallments([FIRST]);
        } catch {
            toast.error('The fee plan could not be saved. Check your connection and try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="today-panel" aria-labelledby={`${uid}-title`}>
            <div className="flex flex-col gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h3 id={`${uid}-title`} className="font-display text-xl font-semibold tracking-tight text-foreground">Fee plans</h3>
                    <p className="mt-1 text-sm text-muted-ink">Split a course fee into installments, each due a set number of days after a student joins.</p>
                </div>
                <button type="button" onClick={handleSave} disabled={saving} className="app-primary shrink-0">
                    {saving ? 'Saving…' : 'Save fee plan'}
                </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <div className="space-y-6">
                    <div>
                        <label htmlFor={`${uid}-name`} className="mb-1.5 block text-sm font-bold text-foreground">Plan name</label>
                        <input
                            id={`${uid}-name`}
                            type="text"
                            placeholder="For example, JEE 2026 standard plan"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="app-field"
                        />
                    </div>

                    <fieldset>
                        <legend className="mb-3 text-sm font-bold text-foreground">Installments</legend>
                        <ol className="space-y-3">
                            {installments.map((inst, idx) => (
                                <li key={idx} className="rounded-2xl border border-border-subtle bg-surface-muted p-4">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                                        <div>
                                            <label htmlFor={`${uid}-d${idx}`} className="mb-1 block text-sm text-muted-ink">Installment {idx + 1}</label>
                                            <input
                                                id={`${uid}-d${idx}`}
                                                type="text"
                                                placeholder="For example, Registration"
                                                value={inst.description}
                                                onChange={(e) => updateInstallment(idx, 'description', e.target.value)}
                                                className="app-field"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor={`${uid}-a${idx}`} className="mb-1 block text-sm text-muted-ink">Amount (₹)</label>
                                            <input
                                                id={`${uid}-a${idx}`}
                                                type="number"
                                                inputMode="numeric"
                                                min={0}
                                                placeholder="0"
                                                value={inst.amount || ''}
                                                onChange={(e) => updateInstallment(idx, 'amount', Number(e.target.value))}
                                                className="app-field tabular-nums"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor={`${uid}-o${idx}`} className="mb-1 block text-sm text-muted-ink">Due after (days)</label>
                                            <input
                                                id={`${uid}-o${idx}`}
                                                type="number"
                                                inputMode="numeric"
                                                min={0}
                                                value={inst.dueOffsetDays}
                                                onChange={(e) => updateInstallment(idx, 'dueOffsetDays', Number(e.target.value))}
                                                className="app-field tabular-nums"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeInstallment(idx)}
                                            disabled={installments.length === 1}
                                            aria-label={`Remove installment ${idx + 1}`}
                                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] text-muted-ink transition-[background-color,color] duration-[var(--dur-micro)] hover:bg-surface hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-border-subtle disabled:pointer-events-none disabled:opacity-40 dark:hover:text-red-300"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <button type="button" onClick={addInstallment} className="app-secondary mt-3">
                            <Plus className="h-4 w-4" aria-hidden="true" /> Add installment
                        </button>
                    </fieldset>
                </div>

                <div className="self-start rounded-2xl border border-border-subtle bg-surface-muted p-5">
                    <h4 className="font-display text-lg font-semibold text-foreground">Schedule</h4>
                    <p className="mt-1 text-sm text-muted-ink">{name.trim() || 'This plan'}, counted from the day a student joins.</p>
                    <ol className="mt-4">
                        {installments.map((inst, idx) => (
                            <li key={idx} className="flex items-baseline justify-between gap-4 border-t border-border-subtle py-3 first:border-t-0">
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-foreground">{inst.description || `Installment ${idx + 1}`}</p>
                                    <p className="text-sm text-muted-ink">{Number(inst.dueOffsetDays) === 0 ? 'Due on joining' : `Due on day ${inst.dueOffsetDays}`}</p>
                                </div>
                                <p className="shrink-0 text-base font-bold tabular-nums text-foreground">{rupees(inst.amount)}</p>
                            </li>
                        ))}
                    </ol>
                    <dl className="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-foreground/80 pt-3">
                        <dt className="text-sm font-bold text-foreground">Total</dt>
                        <dd className="font-display text-2xl font-semibold tabular-nums text-foreground">{rupees(totalAmount)}</dd>
                    </dl>
                </div>
            </div>
        </section>
    );
};
