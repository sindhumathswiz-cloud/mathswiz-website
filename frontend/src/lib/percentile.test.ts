import { describe, expect, it } from 'vitest';
import { estimateFromTable, ntaPercentile, parseCurve, percentileFromCurve } from './percentile';
import { isMistakeType, tallyMistakes } from './mistake-types';

describe('ntaPercentile', () => {
  it('is the share of takers scoring the same or less, as NTA computes it', () => {
    expect(ntaPercentile(10, 10)).toBe(100);
    expect(ntaPercentile(9, 10)).toBe(90);
    expect(ntaPercentile(1, 8)).toBe(12.5);
  });

  it('says nothing with too few takers to mean anything', () => {
    expect(ntaPercentile(3, 4)).toBeNull();
  });

  it('rejects impossible counts', () => {
    expect(ntaPercentile(11, 10)).toBeNull();
  });
});

describe('percentileFromCurve', () => {
  const curve = parseCurve([{ marks: 100, percentile: 90 }, { marks: 50, percentile: 70 }, { marks: 200, percentile: 99.5 }, { marks: 'x', percentile: 5 }]);

  it('sorts the points and drops bad ones', () => {
    expect(curve.map((p) => p.marks)).toEqual([50, 100, 200]);
  });

  it('interpolates between points', () => {
    expect(percentileFromCurve(curve, 75)).toBe(80);
    expect(percentileFromCurve(curve, 150)).toBe(94.75);
  });

  it('holds at the ends instead of extrapolating', () => {
    expect(percentileFromCurve(curve, 10)).toBe(70);
    expect(percentileFromCurve(curve, 300)).toBe(99.5);
  });

  it('gives nothing for an empty table', () => {
    expect(percentileFromCurve([], 100)).toBeNull();
  });
});

describe('estimateFromTable', () => {
  it('carries the share of this test\'s marks onto the full paper, then reads the table', () => {
    // 40 of 80 is half the marks: 150 of a 300-mark paper.
    expect(estimateFromTable(40, 80, { maxMarks: 300, points: [{ marks: 100, percentile: 90 }, { marks: 200, percentile: 99 }] }))
      .toEqual({ equivalentMarks: 150, percentile: 94.5 });
  });

  it('treats a negative score as zero and needs a real test total', () => {
    expect(estimateFromTable(-8, 80, { maxMarks: 300, points: [{ marks: 0, percentile: 10 }, { marks: 300, percentile: 100 }] })?.equivalentMarks).toBe(0);
    expect(estimateFromTable(10, 0, { maxMarks: 300, points: [{ marks: 0, percentile: 10 }] })).toBeNull();
  });
});

describe('mistake types', () => {
  it('accepts only known types', () => {
    expect(isMistakeType('CARELESS')).toBe(true);
    expect(isMistakeType('LAZY')).toBe(false);
    expect(isMistakeType(null)).toBe(false);
  });

  it('tallies the chosen types, most common first', () => {
    expect(tallyMistakes(['CARELESS', null, 'CONCEPT', 'CARELESS']).map((t) => [t.value, t.count])).toEqual([['CARELESS', 2], ['CONCEPT', 1]]);
  });
});
