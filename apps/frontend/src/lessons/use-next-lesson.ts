import {
  nextLesson,
  type OutlineLesson,
  startSupport,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchProgress } from '@/progress/progress-api';
import type { ChosenPath } from './use-learning-path';
import { useLessonHistory } from './use-lesson-history';

/** The next lesson of the path, or that all are done. */
export type NextLesson = OutlineLesson | 'all-done';

/**
 * The next lesson of the path, and whether it is still loading. None without
 * a path, or when the history cannot be loaded: a lesson already done may not
 * be offered as the next. Without the level, the path counts from where the
 * Member said they are.
 */
export function useNextLesson({
  path,
  isLoading,
}: Pick<ChosenPath, 'path' | 'isLoading'>): {
  readonly next?: NextLesson;
  readonly isLoading: boolean;
} {
  const { user, authorizedFetch } = useAuth();
  const lessons = useLessonHistory(path);
  const progress = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(authorizedFetch),
    retry: false,
  });
  if (isLoading || lessons.isLoading || progress.isPending) {
    return { isLoading: true };
  }
  if (path === undefined || !lessons.isKnown) return { isLoading: false };
  const from = startSupport(
    progress.data?.level ?? null,
    user?.selfLevel ?? null,
  );
  const next = nextLesson(path, lessons.history.passed, from);
  return { next: next ?? 'all-done', isLoading: false };
}
