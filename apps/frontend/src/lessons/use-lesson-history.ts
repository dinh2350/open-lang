import {
  countLeft,
  type LessonProgress,
  type PathOutline,
  sentencesToSay,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchLessonProgress } from '@/progress/progress-api';

/** What the Member has done of the lessons of the paths. */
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
  /** How many lessons of the path with this slug they learned and mastered. */
  readonly inPath: (slug: string) => {
    readonly learned: number;
    readonly mastered: number;
  };
}

/** Of how many sentences, how many the Member said alone. */
export interface SaidSoFar {
  readonly said: number;
  readonly of: number;
}

/** The lessons not learned of the topics whose test is passed. */
function skippedBy(
  path: PathOutline | undefined,
  mastered: ReadonlySet<string>,
  learned: ReadonlySet<string>,
): ReadonlySet<string> {
  return new Set(
    (path?.stages ?? [])
      .flatMap(({ topics }) => topics)
      .filter(({ test }) => test !== undefined && mastered.has(test.id))
      .flatMap(({ lessons }) => lessons)
      .filter(({ id }) => !learned.has(id))
      .map(({ id }) => id),
  );
}

function historyOf(
  progress: readonly LessonProgress[],
  path: PathOutline | undefined,
): LessonHistory {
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
  const skipped = skippedBy(path, mastered, learned);
  return {
    learned,
    mastered,
    skipped,
    passed: new Set([...learned, ...skipped]),
    saidSoFar: (lessonId) => {
      const known = progressById.get(lessonId);
      if (known === undefined || sentencesToSay(known) === null) return;
      if (known.said.length === 0 || mastered.has(lessonId)) return;
      return { said: known.said.length, of: known.sentenceCount };
    },
    leftOf: (lessonId) => {
      const known = progressById.get(lessonId);
      return known === undefined ? 0 : countLeft(known);
    },
    inPath: (slug) => {
      const lessons = progress.filter(
        ({ pathSlug, kind }) => pathSlug === slug && kind !== 'test',
      );
      const countIn = (ids: ReadonlySet<string>) =>
        lessons.filter(({ lessonId }) => ids.has(lessonId)).length;
      return { learned: countIn(learned), mastered: countIn(mastered) };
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
 * is empty and `isKnown` is false. It names the lessons skipped of `path` only.
 */
export function useLessonHistory(path?: PathOutline): {
  readonly history: LessonHistory;
  readonly isLoading: boolean;
  readonly isKnown: boolean;
} {
  const progress = useLessonProgress();
  return {
    history: historyOf(progress.data ?? [], path),
    isLoading: progress.isPending,
    isKnown: progress.data !== undefined,
  };
}
