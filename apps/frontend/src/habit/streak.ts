import { type ConversationSummary, LESSON_SECONDS } from '@open-lang/shared';

/** When a lesson began, and how long it was. */
type Lesson = Pick<ConversationSummary, 'createdAt' | 'durationSeconds'>;

const MILLISECONDS_PER_DAY = 86_400_000;

/** The number of the calendar day of `date` on this device, one per day. */
function dayNumber(date: Date): number {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) /
    MILLISECONDS_PER_DAY
  );
}

/** The days that had a lesson. */
function lessonDays(lessons: readonly Lesson[]): Set<number> {
  return new Set(
    lessons
      .filter(({ durationSeconds }) => (durationSeconds ?? 0) >= LESSON_SECONDS)
      .map(({ createdAt }) => dayNumber(new Date(createdAt))),
  );
}

/** At most one missed day in this many is forgiven. */
const FREEZE_DAYS = 7;
const POINTS_PER_LESSON = 10;

/**
 * How many days with a lesson, in a row up to today, or up to yesterday while
 * today has none yet. One missed day does not break the row, at most once in
 * seven days; it is not counted either.
 */
export function streakOf(lessons: readonly Lesson[], today: Date): number {
  const days = lessonDays(lessons);
  let day = dayNumber(today);
  if (!days.has(day)) day -= 1;
  let streak = 0;
  let forgiven = Number.POSITIVE_INFINITY;
  for (;;) {
    if (days.has(day)) {
      streak += 1;
    } else if (forgiven - day >= FREEZE_DAYS && days.has(day - 1)) {
      forgiven = day;
    } else {
      return streak;
    }
    day -= 1;
  }
}

/** Ten points a lesson, and one for each whole minute of it. */
export function xpOf(lessons: readonly Lesson[]): number {
  return lessons
    .map(({ durationSeconds }) => durationSeconds ?? 0)
    .filter((seconds) => seconds >= LESSON_SECONDS)
    .reduce(
      (total, seconds) => total + POINTS_PER_LESSON + Math.floor(seconds / 60),
      0,
    );
}

/** The calendar days since the latest lesson; null before the first one. */
export function daysSinceLastLesson(
  lessons: readonly Lesson[],
  today: Date,
): number | null {
  const days = lessonDays(lessons);
  return days.size === 0 ? null : dayNumber(today) - Math.max(...days);
}

/** A day of this week, as the Start screen shows it. */
export interface WeekDay {
  readonly label: string;
  readonly isStudied: boolean;
  readonly isToday: boolean;
}

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** The days of the week `today` is in, from Monday, and which had a lesson. */
export function weekOf(lessons: readonly Lesson[], today: Date): WeekDay[] {
  const days = lessonDays(lessons);
  const now = dayNumber(today);
  const monday = now - ((today.getDay() + 6) % 7);
  return DAY_LABELS.map((label, index) => ({
    label,
    isStudied: days.has(monday + index),
    isToday: monday + index === now,
  }));
}
