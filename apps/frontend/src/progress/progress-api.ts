import { learnerItemListSchema, type LearnerItemView } from '@open-lang/shared';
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
