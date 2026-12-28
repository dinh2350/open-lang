import type { ConversationSummary } from '@open-lang/shared';
import { LESSON_SECONDS } from '@/habit/streak';

/** The ids of the lessons the Member spent at least three minutes on. */
export function doneLessonsOf(
  conversations: readonly ConversationSummary[] = [],
): ReadonlySet<string | undefined> {
  return new Set(
    conversations
      .filter(({ durationSeconds }) => (durationSeconds ?? 0) >= LESSON_SECONDS)
      .map(({ lessonId }) => lessonId),
  );
}
