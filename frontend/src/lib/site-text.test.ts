import { describe, expect, it } from 'vitest';
import { SITE_TEXT, cleanEdits, lines, mergeText, pairItems, paragraphs, sameEdits, textSlug } from './site-text';

describe('site text', () => {
  it('stores only known fields that differ from the built-in wording', () => {
    expect(cleanEdits('exams', { title: '  New heading  ', lead: SITE_TEXT.exams.fields.lead.value, nope: 'x', included: 3 })).toEqual({ title: 'New heading' });
    expect(cleanEdits('exams', null)).toEqual({});
  });

  it('shows edits over the defaults, and the defaults for anything empty', () => {
    const text = mergeText('pricing', { text: { monthlyPrice: '₹1,099', yearlyPrice: '   ' } });
    expect(text.monthlyPrice).toBe('₹1,099');
    expect(text.yearlyPrice).toBe('₹9,999');
    expect(mergeText('footer', null).facebook).toBe('');
  });

  it('reads lists, paragraphs and heading pairs back as the pages had them', () => {
    expect(pairItems(SITE_TEXT.exams.fields.exams.value).map((e) => e.title)).toEqual(['CBSE boards, Class 11 and 12', 'JEE Main and Advanced', 'NDA', 'CUET']);
    expect(pairItems('Q one\nAnswer\nmore\n\n\nQ two\nA two')).toEqual([{ title: 'Q one', text: 'Answer more' }, { title: 'Q two', text: 'A two' }]);
    expect(lines(' a \n\n b ')).toEqual(['a', 'b']);
    expect(paragraphs(SITE_TEXT.home.fields.teacherBio.value)).toHaveLength(2);
  });

  it('compares saved and live edits regardless of key order', () => {
    expect(sameEdits({ a: '1', b: '2' }, { b: '2', a: '1' })).toBe(true);
    expect(sameEdits({ a: '1' }, {})).toBe(false);
  });

  it('keeps text rows apart from real page slugs', () => {
    expect(textSlug('home')).toBe('text-home');
  });
});
