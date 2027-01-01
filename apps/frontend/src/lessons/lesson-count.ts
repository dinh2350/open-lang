import type { OutlineLesson } from '@open-lang/shared';
import type { LessonHistory } from './use-lesson-history';

/** How far the Member is with a list of lessons. */
export interface LessonCount {
  /** The ones learned, the mastered ones among them. */
  readonly learned: number;
  readonly mastered: number;
  /** The ones the Member need not have: they passed the test. */
  readonly skipped: number;
  readonly of: number;
}

export function countLessons(
  lessons: readonly OutlineLesson[],
  { learned, mastered, skipped }: LessonHistory,
): LessonCount {
  const countIn = (ids: ReadonlySet<string | undefined>) =>
    lessons.filter(({ id }) => ids.has(id)).length;
  return {
    learned: countIn(learned),
    mastered: countIn(mastered),
    skipped: countIn(skipped),
    of: lessons.length,
  };
}

/** The count in words, without the parts that are none. */
export function countText({
  learned,
  mastered,
  skipped,
  of,
}: LessonCount): string {
  return [
    `${String(learned)}/${String(of)} bài đã học`,
    ...(mastered > 0 ? [`${String(mastered)} thành thạo`] : []),
    ...(skipped > 0 ? [`${String(skipped)} bài học vượt`] : []),
  ].join(' · ');
}
