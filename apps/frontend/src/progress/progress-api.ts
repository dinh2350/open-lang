import {
  learnerItemListSchema,
  type LearnerItemView,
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
