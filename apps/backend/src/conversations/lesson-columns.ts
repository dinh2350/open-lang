import { TOPIC_TEST_PREFIX, USER_LESSON_PREFIX } from '@open-lang/shared';

/** Which lesson a Conversation was: at most one of these is set. */
export interface LessonColumns {
  readonly catalogLessonId: string | null;
  readonly testTopicId: string | null;
  readonly userLessonId: string | null;
}

export const LESSON_COLUMNS = {
  catalogLessonId: true,
  testTopicId: true,
  userLessonId: true,
} as const;

/** The id a lesson is started with, as it is stored. */
export function lessonColumnsOf(
  lessonId: string | undefined,
): Partial<LessonColumns> {
  if (lessonId === undefined) return {};
  if (lessonId.startsWith(TOPIC_TEST_PREFIX)) {
    return { testTopicId: lessonId.slice(TOPIC_TEST_PREFIX.length) };
  }
  if (lessonId.startsWith(USER_LESSON_PREFIX)) {
    return { userLessonId: lessonId.slice(USER_LESSON_PREFIX.length) };
  }
  return { catalogLessonId: lessonId };
}

/** The id the lesson is started with, or undefined when it was none. */
export function lessonIdOf({
  catalogLessonId,
  testTopicId,
  userLessonId,
}: LessonColumns): string | undefined {
  if (testTopicId !== null) return `${TOPIC_TEST_PREFIX}${testTopicId}`;
  if (userLessonId !== null) return `${USER_LESSON_PREFIX}${userLessonId}`;
  return catalogLessonId ?? undefined;
}
