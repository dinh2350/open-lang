import {
  type ConversationSummary,
  isLessonDone,
  isTopicTest,
  type LessonProgress,
  lessonById,
  LESSONS,
  sentencesToSay,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { LESSON_SECONDS } from '@/habit/streak';
import { fetchLessonProgress } from '@/progress/progress-api';

/** After this many long sittings of a lesson, the next one is offered. */
const SITTINGS_BEFORE_NEXT = 3;

/** What the Member has done of the lessons of the catalog. */
export interface LessonHistory {
  /** The lessons the Member can do without help. */
  readonly done: ReadonlySet<string | undefined>;
  /** The others of a topic whose test they passed: they know it already. */
  readonly skipped: ReadonlySet<string | undefined>;
  /** All those, and the ones they sat long enough on to go on to the next. */
  readonly passed: ReadonlySet<string | undefined>;
  /** How much of a lesson not yet done they said alone, if anything. */
  readonly saidSoFar: (lessonId: string) => SaidSoFar | undefined;
}

/** Of how many sentences, how many the Member said alone. */
export interface SaidSoFar {
  readonly said: number;
  readonly of: number;
}

/** How many sittings of at least three minutes each lesson had. */
function longSittingsOf(
  conversations: readonly ConversationSummary[],
): ReadonlyMap<string, number> {
  const sittings = new Map<string, number>();
  for (const { lessonId, durationSeconds } of conversations) {
    if (lessonId !== undefined && (durationSeconds ?? 0) >= LESSON_SECONDS) {
      sittings.set(lessonId, (sittings.get(lessonId) ?? 0) + 1);
    }
  }
  return sittings;
}

/** The lessons not done of the topics whose test is. */
function skippedBy(done: ReadonlySet<string>): ReadonlySet<string> {
  const topics = new Set(
    [...done]
      .map((id) => lessonById(id))
      .filter((lesson) => lesson !== undefined && isTopicTest(lesson))
      .map((test) => test?.topic),
  );
  return new Set(
    LESSONS.filter(({ id, topic }) => topics.has(topic) && !done.has(id)).map(
      ({ id }) => id,
    ),
  );
}

function historyOf(
  conversations: readonly ConversationSummary[],
  progress: readonly LessonProgress[],
): LessonHistory {
  const sittings = longSittingsOf(conversations);
  const saidOf = new Map(
    progress.map(({ lessonId, said }) => [lessonId, said]),
  );
  const done = new Set<string>();
  for (const id of new Set([...sittings.keys(), ...saidOf.keys()])) {
    const lesson = lessonById(id);
    if (
      lesson !== undefined &&
      isLessonDone(lesson, saidOf.get(id) ?? [], sittings.has(id))
    ) {
      done.add(id);
    }
  }
  const sat = [...sittings]
    .filter(([, count]) => count >= SITTINGS_BEFORE_NEXT)
    .map(([id]) => id);
  const skipped = skippedBy(done);
  return {
    done,
    skipped,
    passed: new Set([...done, ...skipped, ...sat]),
    saidSoFar: (lessonId) => {
      const lesson = lessonById(lessonId);
      const said = saidOf.get(lessonId)?.length ?? 0;
      if (lesson === undefined || sentencesToSay(lesson) === null) return;
      if (said === 0 || done.has(lessonId)) return;
      return { said, of: lesson.sentences.length };
    },
  };
}

/** What the Member said alone of each lesson, once it is loaded. */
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
 * What the Member has done of the lessons. While something of it is not
 * loaded, `history` has only what is known, and `isKnown` is false.
 */
export function useLessonHistory(): {
  readonly history: LessonHistory;
  readonly isLoading: boolean;
  readonly isKnown: boolean;
} {
  const { user, authorizedFetch } = useAuth();
  const conversations = useQuery({
    queryKey: ['conversations', user?.id],
    queryFn: () => fetchConversations(authorizedFetch),
    retry: false,
  });
  const progress = useLessonProgress();
  return {
    history: historyOf(
      conversations.data?.conversations ?? [],
      progress.data ?? [],
    ),
    isLoading: conversations.isPending || progress.isPending,
    isKnown: conversations.data !== undefined && progress.data !== undefined,
  };
}
