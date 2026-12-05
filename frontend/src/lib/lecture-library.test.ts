import { describe, expect, it } from 'vitest';
import { groupLectures, isMicrosoftRecording, UNFILED_CHAPTER } from './lecture-library';

const lecture = (id: string, chapter: string | null, day: number) => ({
  id, title: `Class ${id}`, startTime: new Date(2026, 10, day), recordingUrl: `https://example.sharepoint.com/${id}`, chapter,
});

describe('groupLectures', () => {
  it('files recordings by chapter in syllabus order, unsorted ones last, each chapter in teaching order', () => {
    const groups = groupLectures([
      lecture('a', 'Integrals', 5),
      lecture('b', null, 1),
      lecture('c', 'Matrices', 9),
      lecture('d', 'Integrals', 2),
    ], 'Class 12');
    expect(groups.map((g) => g.chapter)).toEqual(['Matrices', 'Integrals', UNFILED_CHAPTER]);
    expect(groups[1].lectures.map((l) => l.id)).toEqual(['d', 'a']);
  });

  it('keeps a chapter name outside the syllabus list rather than dropping it', () => {
    const groups = groupLectures([lecture('a', 'Revision: full syllabus', 1)], 'Class 12');
    expect(groups[0].chapter).toBe('Revision: full syllabus');
  });
});

describe('isMicrosoftRecording', () => {
  it('recognises Teams and OneDrive recording links', () => {
    expect(isMicrosoftRecording('https://contoso-my.sharepoint.com/personal/x/recording.mp4')).toBe(true);
    expect(isMicrosoftRecording('https://teams.microsoft.com/l/meetingrecap')).toBe(true);
    expect(isMicrosoftRecording('https://www.youtube.com/watch?v=x')).toBe(false);
    expect(isMicrosoftRecording('not a url')).toBe(false);
  });
});
