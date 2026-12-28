import {
  type CharacterId,
  type LessonMode,
  type RoomTokenRequest,
  roomTokenResponseSchema,
} from '@open-lang/shared';
import { TokenSource } from 'livekit-client';
import type { AuthorizedFetch } from '@/auth/auth-context';

/**
 * A new source of Room Tokens for the signed-in User. It caches the last Room
 * Token until a Conversation uses it.
 */
export function createRoomTokenSource(
  authorizedFetch: AuthorizedFetch,
  mode: LessonMode = 'lesson',
  lessonId?: string,
  character?: CharacterId,
) {
  const query = new URLSearchParams({
    ...(mode !== 'lesson' && { mode }),
    ...(lessonId !== undefined && { lessonId }),
    ...(character !== undefined && { character }),
  }).toString();
  const path = query === '' ? '/api/token' : `/api/token?${query}`;
  return TokenSource.custom(() => requestRoomToken(authorizedFetch, path));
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
