import { USER_LESSON_ID } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchMyLessons } from './my-lessons-api';
import { useLesson } from './use-catalog';

/** What the Conversation page needs of a lesson. */
export interface ChosenLesson {
  readonly id: string;
  readonly title: string;
  readonly goal: string;
  /** None for the next lesson of a path, whose outline leaves them out. */
  readonly tasks?: readonly string[];
  /** Only its sentences the Member has not said alone yet. */
  readonly onlyMissing?: boolean;
}

/**
 * The lesson of a path, or written for the User, that `id` names, and
 * whether it is still loading. None when there is no such lesson.
 */
export function useChosenLesson(id: string | null): {
  readonly lesson: ChosenLesson | undefined;
  readonly isLoading: boolean;
} {
  const { user, authorizedFetch } = useAuth();
  const inCatalog = useLesson(id ?? undefined);
  const mine = useQuery({
    queryKey: ['user-lessons', user?.id],
    queryFn: () => fetchMyLessons(authorizedFetch),
    enabled: id !== null && USER_LESSON_ID.test(id),
    retry: false,
  });
  return {
    lesson: inCatalog.data ?? mine.data?.find((lesson) => lesson.id === id),
    isLoading: inCatalog.isLoading || mine.isLoading,
  };
}
