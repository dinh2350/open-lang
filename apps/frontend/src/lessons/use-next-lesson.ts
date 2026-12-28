import { type Lesson, nextLesson, suggestedStage } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { fetchProgress } from '@/progress/progress-api';
import { doneLessonsOf } from './done-lessons';

/**
 * The next lesson of the office path, or `all-done`. None while it loads and
 * when the history cannot be loaded: a lesson already done may not be offered
 * as the next. Without the level, the path counts from its first stage.
 */
export function useNextLesson(): Lesson | 'all-done' | undefined {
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
  if (conversations.data === undefined || progress.isPending) return undefined;
  return (
    nextLesson(
      doneLessonsOf(conversations.data.conversations),
      suggestedStage(progress.data?.level ?? null),
    ) ?? 'all-done'
  );
}
