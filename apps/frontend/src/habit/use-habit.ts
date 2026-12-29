import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { fetchLearnerItems } from '@/progress/progress-api';
import {
  daysSinceLastLesson,
  streakOf,
  type WeekDay,
  weekOf,
  xpOf,
} from './streak';

/**
 * What the Start panel says about the Member's habit. Nothing of it is needed
 * to start a lesson, so what cannot be loaded is left out.
 */
export function useHabit(): {
  readonly streak: number;
  readonly daysAway: number | null;
  readonly canReview: boolean;
  readonly xp: number;
  /** The history is loaded and holds no lesson yet. */
  readonly isNew: boolean;
  /** The days of this week, from Monday. */
  readonly week: readonly WeekDay[];
} {
  const { user, authorizedFetch } = useAuth();
  const conversations = useQuery({
    // The keys name the User, as on the pages that load the same things.
    queryKey: ['conversations', user?.id],
    queryFn: () => fetchConversations(authorizedFetch),
    retry: false,
  });
  const items = useQuery({
    queryKey: ['learner-items', user?.id],
    queryFn: () => fetchLearnerItems(authorizedFetch),
    retry: false,
  });
  const history = conversations.data?.conversations ?? [];
  const today = new Date();
  return {
    streak: streakOf(history, today),
    xp: xpOf(history),
    week: weekOf(history, today),
    isNew: conversations.data !== undefined && history.length === 0,
    daysAway: daysSinceLastLesson(history, today),
    canReview: items.data?.some(({ group }) => group === 'due') ?? false,
  };
}
