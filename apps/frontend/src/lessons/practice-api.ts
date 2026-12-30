import {
  type MistakeGroup,
  type PracticeRequest,
  practiceResponseSchema,
  type PracticeSuggestion,
  type UserLesson,
  userLessonSchema,
} from '@open-lang/shared';
import type { AuthorizedFetch } from '@/auth/auth-context';

const PATH = '/api/learner/practice';

async function bodyOf(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`${PATH} failed with status ${String(response.status)}`);
  }
  return response.json();
}

/** The kind of mistake the signed-in User keeps making, if there is one. */
export async function fetchPractice(
  authorizedFetch: AuthorizedFetch,
): Promise<PracticeSuggestion | null> {
  const body = await bodyOf(await authorizedFetch(PATH));
  return practiceResponseSchema.parse(body).suggestion;
}

/** The lesson that practises it, written on the first request. */
export async function requestPractice(
  authorizedFetch: AuthorizedFetch,
  group: MistakeGroup,
): Promise<UserLesson> {
  const request: PracticeRequest = { group };
  const response = await authorizedFetch(PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  return userLessonSchema.parse(await bodyOf(response));
}
