import { type Lesson, lessonById, USER_LESSON_ID } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchMyLessons } from './my-lessons-api';

/** What the Conversation page needs of a lesson. */
export type ChosenLesson = Pick<Lesson, 'id' | 'title' | 'goal' | 'tasks'> & {
  /** Only its sentences the Member has not said alone yet. */
  readonly onlyMissing?: boolean;
};

/**
 * The lesson of the catalog, or written for the User, that `id` names, and
 * whether it is still loading. None when there is no such lesson.
 */
export function useChosenLesson(id: string | null): {
  readonly lesson: ChosenLesson | undefined;
  readonly isLoading: boolean;
} {
  const { user, authorizedFetch } = useAuth();
  const mine = useQuery({
    queryKey: ['user-lessons', user?.id],
    queryFn: () => fetchMyLessons(authorizedFetch),
    enabled: id !== null && USER_LESSON_ID.test(id),
    retry: false,
  });
  return {
    lesson:
      lessonById(id ?? undefined) ??
      mine.data?.find((lesson) => lesson.id === id),
    isLoading: mine.isLoading,
  };
}
