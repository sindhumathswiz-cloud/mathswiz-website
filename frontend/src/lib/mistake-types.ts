/**
 * Why a student got a question wrong, chosen by them on the test review (TestResponse.mistakeType). Different causes
 * need different fixes: a concept gap needs the chapter again, a careless slip needs checking habits, running out of
 * time needs speed practice.
 */
export const MISTAKE_TYPES = [
  { value: 'CONCEPT', label: "Didn't know the concept", fix: 'Go back to the chapter, then practise it.' },
  { value: 'CARELESS', label: 'Careless slip', fix: 'Re-read the question and check your final line before moving on.' },
  { value: 'CALCULATION', label: 'Calculation error', fix: 'Write each step; check signs and arithmetic.' },
  { value: 'MISREAD', label: 'Misread the question', fix: 'Underline what is asked before you start.' },
  { value: 'TIME_PRESSURE', label: 'Ran out of time', fix: 'Practise timed sets; leave long questions for later.' },
  { value: 'GUESSED', label: 'Guessed', fix: 'With negative marking, guess only when you can rule out options.' },
] as const;

export type MistakeType = (typeof MISTAKE_TYPES)[number]['value'];

export function isMistakeType(value: unknown): value is MistakeType {
  return typeof value === 'string' && MISTAKE_TYPES.some((t) => t.value === value);
}

export function mistakeLabel(value: string | null | undefined): string | null {
  return MISTAKE_TYPES.find((t) => t.value === value)?.label ?? null;
}

/** How many of each mistake type, most common first, for the summary at the top of a review. */
export function tallyMistakes(types: Array<string | null | undefined>): Array<{ value: MistakeType; label: string; fix: string; count: number }> {
  return MISTAKE_TYPES
    .map((t) => ({ value: t.value, label: t.label, fix: t.fix, count: types.filter((v) => v === t.value).length }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);
}
