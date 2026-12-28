import {
  userLessonListSchema,
  type UserLesson,
  userLessonSchema,
  type WriteLessonRequest,
} from '@open-lang/shared';
import type { AuthorizedFetch } from '@/auth/auth-context';

const PATH = '/api/lessons/mine';

/** The User keeps as many lessons as they can. */
export class TooManyLessonsError extends Error {}

function failed(response: Response): Error {
  return new Error(`${PATH} failed with status ${String(response.status)}`);
}

/** The lessons written for the signed-in User, newest first. */
export async function fetchMyLessons(
  authorizedFetch: AuthorizedFetch,
): Promise<UserLesson[]> {
  const response = await authorizedFetch(PATH);
  if (!response.ok) throw failed(response);
  return userLessonListSchema.parse(await response.json()).lessons;
}

/** Has a lesson written for the goal; a blank goal leaves it to the model. */
export async function writeMyLesson(
  authorizedFetch: AuthorizedFetch,
  goal: string,
): Promise<UserLesson> {
  const body: WriteLessonRequest = { goal };
  const response = await authorizedFetch(PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.status === 409) throw new TooManyLessonsError();
  if (!response.ok) throw failed(response);
  return userLessonSchema.parse(await response.json());
}

export async function deleteMyLesson(
  authorizedFetch: AuthorizedFetch,
  id: string,
): Promise<void> {
  const response = await authorizedFetch(`${PATH}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw failed(response);
}
