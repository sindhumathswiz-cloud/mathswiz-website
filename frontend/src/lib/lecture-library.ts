import { canonicalChapters } from '@/lib/chapter-classifier';

/**
 * The recorded-lecture library: class recordings (LiveClass.recordingUrl, from Teams) filed by the chapter the teacher
 * set on each class, in the order the chapters come in the syllabus. Recordings not yet filed come last, so nothing
 * recorded is ever missing from the list.
 */

export interface LectureItem {
  id: string;
  title: string;
  startTime: string | Date;
  recordingUrl: string;
  chapter: string | null;
  batchName?: string | null;
}

export interface LectureGroup<T extends LectureItem = LectureItem> {
  chapter: string;
  lectures: T[];
}

export const UNFILED_CHAPTER = 'Not yet sorted into a chapter';

export function groupLectures<T extends LectureItem>(lectures: T[], className?: string | null): Array<LectureGroup<T>> {
  const order = canonicalChapters(className ?? undefined);
  const groups = new Map<string, T[]>();
  for (const lecture of lectures) {
    const key = lecture.chapter?.trim() || UNFILED_CHAPTER;
    groups.set(key, [...(groups.get(key) ?? []), lecture]);
  }
  const rank = (chapter: string) => {
    if (chapter === UNFILED_CHAPTER) return Number.MAX_SAFE_INTEGER;
    const i = order.indexOf(chapter);
    return i < 0 ? order.length : i;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([chapter, items]) => ({
      chapter,
      // Within a chapter, in the order they were taught.
      lectures: [...items].sort((x, y) => new Date(x.startTime).getTime() - new Date(y.startTime).getTime()),
    }));
}

/** Teams, OneDrive and SharePoint recording links open in Microsoft's player; anything else is a plain link. */
export function isMicrosoftRecording(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return /(^|\.)(sharepoint\.com|microsoftstream\.com|teams\.microsoft\.com|onedrive\.live\.com|1drv\.ms)$/i.test(host);
  } catch {
    return false;
  }
}
