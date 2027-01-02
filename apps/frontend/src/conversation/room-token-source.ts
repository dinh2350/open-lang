import {
  type CharacterId,
  type LessonMode,
  type RoomTokenRequest,
  roomTokenResponseSchema,
} from '@open-lang/shared';
import { TokenSource } from 'livekit-client';
import type { AuthorizedFetch } from '@/auth/auth-context';
import { saysTalkTimeIsUsedUp, TalkTimeUsedUpError } from './talk-time-api';

/**
 * The source of one Conversation's Room Token, for the signed-in User. The
 * backend records a Conversation for each Room Token it issues, so this asks
 * for one only: when a session ends, `useSession` fetches a token for a next
 * session, and gets the same one again. A request that failed can be retried.
 */
export function createRoomTokenSource(
  authorizedFetch: AuthorizedFetch,
  {
    mode,
    lessonId,
    onlyMissing = false,
    character,
  }: {
    readonly mode: LessonMode;
    readonly lessonId?: string;
    /** Only the sentences of the lesson the User has not said alone yet. */
    readonly onlyMissing?: boolean;
    readonly character: CharacterId;
  },
) {
  const query = new URLSearchParams({
    ...(mode !== 'lesson' && { mode }),
    ...(lessonId !== undefined && { lessonId }),
    ...(onlyMissing && { only: 'missing' }),
    character,
  }).toString();
  const path = `/api/token?${query}`;
  let issued: Awaited<ReturnType<typeof requestRoomToken>> | undefined;
  return TokenSource.custom(async () => {
    issued ??= await requestRoomToken(authorizedFetch, path);
    return issued;
  });
}

/**
 * Gets a Room Token from the backend's standard token endpoint, with the
 * User's Auth Token. The backend chooses the room, the participant identity
 * and the Agent dispatch itself, so the request carries no field. The User's
 * choices, the kind of Conversation, the lesson and the character, go in the
 * query of `path`.
 */
async function requestRoomToken(
  authorizedFetch: AuthorizedFetch,
  path: string,
) {
  const request: RoomTokenRequest = {};
  const response = await authorizedFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  if (await saysTalkTimeIsUsedUp(response)) {
    throw new TalkTimeUsedUpError();
  }
  if (!response.ok) {
    throw new Error(
      `Room Token request failed with status ${String(response.status)}`,
    );
  }
  const roomToken = roomTokenResponseSchema.parse(await response.json());
  return {
    serverUrl: roomToken.server_url,
    participantToken: roomToken.participant_token,
  };
}
