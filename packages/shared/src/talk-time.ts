import { z } from 'zod';

/** The `errorCode` of the `429` for a Room Token once the day's talk time is used up. */
export const TALK_TIME_USED_UP = 'TALK_TIME_USED_UP';

/** Body of `GET /api/talk-time`. */
export const talkTimeSchema = z.object({
  /** How long the User may still talk with the tutor today; null for no limit. */
  leftSeconds: z.number().int().nonnegative().nullable(),
});

export type TalkTime = z.infer<typeof talkTimeSchema>;
