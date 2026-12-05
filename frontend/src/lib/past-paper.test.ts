import { describe, expect, it } from 'vitest';
import { parsePastPaperTag, pastPaperFromTags, pastPaperLabel } from './past-paper';

describe('parsePastPaperTag', () => {
  it.each([
    ['CBSE Delhi 2017', { exam: 'CBSE', year: 2017, session: 'Delhi' }],
    ['CBSE (F) 2013', { exam: 'CBSE', year: 2013, session: 'Foreign' }],
    ['CBSE (AI) 2014', { exam: 'CBSE', year: 2014, session: 'All India' }],
    ['CBSE AI 2010', { exam: 'CBSE', year: 2010, session: 'All India' }],
    ['CBSE All India 2013', { exam: 'CBSE', year: 2013, session: 'All India' }],
    ['CBSE Foreign 2010', { exam: 'CBSE', year: 2010, session: 'Foreign' }],
    ['CBSE 2019', { exam: 'CBSE', year: 2019, session: null }],
    ['Delhi 2019', { exam: 'CBSE', year: 2019, session: 'Delhi' }],
    ['All India 2013', { exam: 'CBSE', year: 2013, session: 'All India' }],
    ['CBSE SQP 2020-21', { exam: 'CBSE', year: 2021, session: 'Sample paper' }],
    ['CBSE Sample Paper 2018', { exam: 'CBSE', year: 2018, session: 'Sample paper' }],
    ['CBSE Term-1 2021-22', { exam: 'CBSE', year: 2021, session: 'Term 1' }],
    ['CBSE Term-I 2021', { exam: 'CBSE', year: 2021, session: 'Term 1' }],
    ['CBSE Comptt 2018', { exam: 'CBSE', year: 2018, session: 'Compartment' }],
    ['CBSE Ajmer 2015', { exam: 'CBSE', year: 2015, session: 'Regional' }],
    ['NDA 2019', { exam: 'NDA', year: 2019, session: null }],
    ['NDA (II) 2021', { exam: 'NDA', year: 2021, session: 'NDA II' }],
    ['JEE Main 2024 (24 Jan Shift 1)', { exam: 'JEE Main', year: 2024, session: '24 Jan Shift 1' }],
    ['JEE Mains 2023', { exam: 'JEE Main', year: 2023, session: null }],
    ['AIEEE 2011', { exam: 'JEE Main', year: 2011, session: null }],
    ['JEE Advanced 2016 Paper 2', { exam: 'JEE Advanced', year: 2016, session: 'Paper 2' }],
    ['IIT-JEE 2010', { exam: 'JEE Advanced', year: 2010, session: null }],
    ['CUET 2023', { exam: 'CUET', year: 2023, session: null }],
  ])('reads %s', (tag, expected) => {
    expect(parsePastPaperTag(tag)).toEqual(expected);
  });

  it.each(['PYQ', 'CBSE', 'CBSE Boards', 'CBSE Question Bank', 'NCERT Exemplar', 'Integrals of standard functions', 'Hint Available', ''])(
    'gives nothing for %s, which names no paper',
    (tag) => {
      expect(parsePastPaperTag(tag)).toBeNull();
    },
  );

  it('rejects a range that is not one academic year', () => {
    expect(parsePastPaperTag('CBSE 2015-18')).toBeNull();
  });
});

describe('pastPaperFromTags', () => {
  it('files a question set in several papers under the earliest one', () => {
    expect(pastPaperFromTags(['PYQ', 'CBSE Delhi 2017', 'CBSE (AI) 2012', 'Matrices'])).toEqual({ exam: 'CBSE', year: 2012, session: 'All India' });
  });

  it('gives nothing for a question with no paper tag', () => {
    expect(pastPaperFromTags(['PYQ', 'Matrices'])).toBeNull();
    expect(pastPaperFromTags(null)).toBeNull();
  });
});

describe('pastPaperLabel', () => {
  it('names the exam, year and paper', () => {
    expect(pastPaperLabel({ exam: 'CBSE', year: 2017, session: 'Delhi' })).toBe('CBSE 2017 · Delhi');
    expect(pastPaperLabel({ exam: 'NDA', year: 2019, session: null })).toBe('NDA 2019');
  });
});
