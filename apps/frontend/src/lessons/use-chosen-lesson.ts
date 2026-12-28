import { type Lesson, lessonById, USER_LESSON_ID } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchMyLessons } from './my-lessons-api';

/** What the Conversation page needs of a lesson. */
export type ChosenLesson = Pick<Lesson, 'id' | 'title' | 'goal' | 'tasks'>;

/** The lesson of the catalog, or written for the User, that `id` names. */
export function useChosenLesson(id: string | null): ChosenLesson | undefined {
  const { user, authorizedFetch } = useAuth();
  const mine = useQuery({
    queryKey: ['user-lessons', user?.id],
    queryFn: () => fetchMyLessons(authorizedFetch),
    enabled: id !== null && USER_LESSON_ID.test(id),
    retry: false,
  });
  return (
    lessonById(id ?? undefined) ?? mine.data?.find((lesson) => lesson.id === id)
  );
}
