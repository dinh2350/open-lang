import {
  TALK_TIME_USED_UP,
  type TalkTime,
  talkTimeSchema,
} from '@open-lang/shared';
import { z } from 'zod';
import type { AuthorizedFetch } from '@/auth/auth-context';

/** The backend gives no Room Token: the talk time of the day is used up. */
export class TalkTimeUsedUpError extends Error {
  constructor() {
    super('The talk time of the day is used up');
    this.name = 'TalkTimeUsedUpError';
  }
}

const usedUpSchema = z.object({ errorCode: z.literal(TALK_TIME_USED_UP) });

/** Whether the answer to a Room Token request says the talk time is used up. */
export async function saysTalkTimeIsUsedUp(
  response: Response,
): Promise<boolean> {
  if (response.status !== 429) return false;
  const body: unknown = await response.json().catch(() => null);
  return usedUpSchema.safeParse(body).success;
}

/** How long the signed-in User may still talk with the tutor today. */
export async function fetchTalkTime(
  authorizedFetch: AuthorizedFetch,
): Promise<TalkTime> {
  const path = '/api/talk-time';
  const response = await authorizedFetch(path);
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return talkTimeSchema.parse(await response.json());
}
