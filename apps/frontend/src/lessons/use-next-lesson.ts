import {
  type LearningPath,
  type Lesson,
  nextLesson,
  startStage,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { fetchProgress } from '@/progress/progress-api';
import { doneLessonsOf } from './done-lessons';

/** The next lesson of the path, or that all are done. */
export type NextLesson = Lesson | 'all-done';

/**
 * The next lesson of the path, and whether it is still loading. None
 * when the history cannot be loaded: a lesson already done may not be offered
 * as the next. Without the level, the path counts from where the
 * Member said they are.
 */
export function useNextLesson(path: LearningPath): {
  readonly next?: NextLesson;
  readonly isLoading: boolean;
} {
  const { user, authorizedFetch } = useAuth();
  const conversations = useQuery({
    queryKey: ['conversations', user?.id],
    queryFn: () => fetchConversations(authorizedFetch),
    retry: false,
  });
  const progress = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(authorizedFetch),
    retry: false,
  });
  if (conversations.isPending || progress.isPending) return { isLoading: true };
  if (conversations.data === undefined) return { isLoading: false };
  const from = startStage(
    path,
    progress.data?.level ?? null,
    user?.selfLevel ?? null,
  );
  const next = nextLesson(
    path,
    doneLessonsOf(conversations.data.conversations),
    from,
  );
  return { next: next ?? 'all-done', isLoading: false };
}
