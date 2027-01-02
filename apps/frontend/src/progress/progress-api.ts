import {
  type Habit,
  habitSchema,
  learnerItemListSchema,
  type LearnerItemView,
  type LessonProgress,
  lessonProgressListSchema,
  type Progress,
  progressSchema,
} from '@open-lang/shared';
import type { AuthorizedFetch } from '@/auth/auth-context';

/** What the tutor has taught the signed-in User, the ones due soonest first. */
export async function fetchLearnerItems(
  authorizedFetch: AuthorizedFetch,
): Promise<LearnerItemView[]> {
  const path = '/api/learner/items';
  const response = await authorizedFetch(path);
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return learnerItemListSchema.parse(await response.json()).items;
}

/** The User's recent lessons and what they forget most. */
export async function fetchProgress(
  authorizedFetch: AuthorizedFetch,
): Promise<Progress> {
  const path = '/api/learner/progress';
  const response = await authorizedFetch(path);
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return progressSchema.parse(await response.json());
}

/** When the User had a lesson that counts, and for how long. */
export async function fetchHabit(
  authorizedFetch: AuthorizedFetch,
): Promise<Habit> {
  const path = '/api/learner/habit';
  const response = await authorizedFetch(path);
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return habitSchema.parse(await response.json());
}

/** What the User has said on their own of each lesson, any sitting of it. */
export async function fetchLessonProgress(
  authorizedFetch: AuthorizedFetch,
): Promise<LessonProgress[]> {
  const path = '/api/learner/lessons';
  const response = await authorizedFetch(path);
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return lessonProgressListSchema.parse(await response.json()).lessons;
}
