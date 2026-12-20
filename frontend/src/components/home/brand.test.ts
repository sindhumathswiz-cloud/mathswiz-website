import { describe, expect, it } from 'vitest';
import { brandIsLight } from './HomePageClient';

describe('brandIsLight: the text colour on a brand-coloured button', () => {
  it('puts dark ink on light colours and light text on dark ones', () => {
    expect(brandIsLight('#fcd34d')).toBe(true);
    expect(brandIsLight('#fff')).toBe(true);
    expect(brandIsLight('#4f46e5')).toBe(false);
    expect(brandIsLight('#141833')).toBe(false);
  });
  it('treats a value it cannot read as dark, so the text stays light', () => {
    expect(brandIsLight('indigo')).toBe(false);
  });
});
