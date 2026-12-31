import {
  isTopicTest,
  type LessonProgress,
  lessonById,
  LESSONS,
  sentencesLeft,
  sentencesToSay,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchLessonProgress } from '@/progress/progress-api';

/** What the Member has done of the lessons of the catalog. */
export interface LessonHistory {
  /** The lessons the Member had long enough, and all the mastered ones. */
  readonly learned: ReadonlySet<string | undefined>;
  /** The lessons the Member can do without help. */
  readonly mastered: ReadonlySet<string | undefined>;
  /** The others of a topic whose test they passed: they know it already. */
  readonly skipped: ReadonlySet<string | undefined>;
  /** All those: the next lesson is none of them. */
  readonly passed: ReadonlySet<string | undefined>;
  /** How much of a lesson not yet mastered they said alone, if anything. */
  readonly saidSoFar: (lessonId: string) => SaidSoFar | undefined;
  /** How many sentences are left to say of a lesson begun, not mastered. */
  readonly leftOf: (lessonId: string) => number;
}

/** Of how many sentences, how many the Member said alone. */
export interface SaidSoFar {
  readonly said: number;
  readonly of: number;
}

/** The lessons not learned of the topics whose test is passed. */
function skippedBy(
  mastered: ReadonlySet<string>,
  learned: ReadonlySet<string>,
): ReadonlySet<string> {
  const topics = new Set(
    [...mastered]
      .map((id) => lessonById(id))
      .filter((lesson) => lesson !== undefined && isTopicTest(lesson))
      .map((test) => test?.topic),
  );
  return new Set(
    LESSONS.filter(
      ({ id, topic }) => topics.has(topic) && !learned.has(id),
    ).map(({ id }) => id),
  );
}

/** How many sentences are left to say of a lesson begun; none once mastered. */
export function sentencesLeftOf({
  lessonId,
  said,
  masteredAt,
}: LessonProgress): number {
  const lesson = lessonById(lessonId);
  return lesson === undefined || masteredAt !== undefined
    ? 0
    : sentencesLeft(lesson, said).length;
}

function historyOf(progress: readonly LessonProgress[]): LessonHistory {
  const progressById = new Map(
    progress.map((lesson) => [lesson.lessonId, lesson]),
  );
  const idsOf = (lessons: readonly LessonProgress[]) =>
    new Set(lessons.map(({ lessonId }) => lessonId));
  const mastered = idsOf(
    progress.filter(({ masteredAt }) => masteredAt !== undefined),
  );
  const learned = idsOf(
    progress.filter(
      ({ learnedAt, masteredAt }) => (learnedAt ?? masteredAt) !== undefined,
    ),
  );
  const skipped = skippedBy(mastered, learned);
  return {
    learned,
    mastered,
    skipped,
    passed: new Set([...learned, ...skipped]),
    saidSoFar: (lessonId) => {
      const lesson = lessonById(lessonId);
      const said = progressById.get(lessonId)?.said.length ?? 0;
      if (lesson === undefined || sentencesToSay(lesson) === null) return;
      if (said === 0 || mastered.has(lessonId)) return;
      return { said, of: lesson.sentences.length };
    },
    leftOf: (lessonId) => {
      const known = progressById.get(lessonId);
      return known === undefined ? 0 : sentencesLeftOf(known);
    },
  };
}

/** How far the Member is with each lesson, once it is loaded. */
export function useLessonProgress(refetchInterval: number | false = false) {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: ['lesson-progress', user?.id],
    queryFn: () => fetchLessonProgress(authorizedFetch),
    refetchInterval,
    retry: false,
  });
}

/**
 * What the Member has done of the lessons. While it is not loaded, `history`
 * is empty and `isKnown` is false.
 */
export function useLessonHistory(): {
  readonly history: LessonHistory;
  readonly isLoading: boolean;
  readonly isKnown: boolean;
} {
  const progress = useLessonProgress();
  return {
    history: historyOf(progress.data ?? []),
    isLoading: progress.isPending,
    isKnown: progress.data !== undefined,
  };
}
