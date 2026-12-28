import type { ConversationSummary } from '@open-lang/shared';

/** A shorter Conversation is a try, not a day of study. */
export const LESSON_SECONDS = 180;
const MILLISECONDS_PER_DAY = 86_400_000;

/** The number of the calendar day of `date` on this device, one per day. */
function dayNumber(date: Date): number {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) /
    MILLISECONDS_PER_DAY
  );
}

/** The days that had a lesson. */
function lessonDays(
  conversations: readonly ConversationSummary[],
): Set<number> {
  return new Set(
    conversations
      .filter(({ durationSeconds }) => (durationSeconds ?? 0) >= LESSON_SECONDS)
      .map(({ createdAt }) => dayNumber(new Date(createdAt))),
  );
}

/**
 * How many days in a row had a lesson, up to today, or up to yesterday while
 * today has none yet.
 */
export function streakOf(
  conversations: readonly ConversationSummary[],
  today: Date,
): number {
  const days = lessonDays(conversations);
  let day = dayNumber(today);
  if (!days.has(day)) day -= 1;
  let streak = 0;
  while (days.has(day - streak)) streak += 1;
  return streak;
}

/** The calendar days since the latest lesson; null before the first one. */
export function daysSinceLastLesson(
  conversations: readonly ConversationSummary[],
  today: Date,
): number | null {
  const days = lessonDays(conversations);
  return days.size === 0 ? null : dayNumber(today) - Math.max(...days);
}
