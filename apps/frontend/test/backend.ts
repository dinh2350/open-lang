import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { vi } from 'vitest';
import { adminHandlers, resetAdminBackend } from './admin-backend';
import { catalogHandlers } from './catalog-backend';
import {
  conversationHandlers,
  resetConversationsBackend,
} from './conversations-backend';
import {
  authHandlers,
  refusalOfAuthorization,
  resetAuthBackend,
} from './auth-backend';

export const TEST_LIVEKIT_URL = 'ws://livekit.test:7880';
const TEST_AGENT_NAME = 'test-agent';
const TEN_MINUTES_IN_SECONDS = 600;

function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/**
 * A Room Token with the claims the backend issues: a new room, a new
 * participant identity and a dispatch of the Agent. livekit-client only
 * decodes it; the unconnected Room never checks its signature.
 */
function roomToken(roomName: string): string {
  const nowInSeconds = Math.floor(Date.now() / 1000);
  const claims = {
    sub: `participant-in-${roomName}`,
    iat: nowInSeconds,
    exp: nowInSeconds + TEN_MINUTES_IN_SECONDS,
    video: {
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
    },
    roomConfig: { agents: [{ agentName: TEST_AGENT_NAME }] },
  };
  return `${base64UrlJson({ alg: 'HS256', typ: 'JWT' })}.${base64UrlJson(claims)}.unsigned`;
}

const issuedRoomTokens: string[] = [];
const roomTokenAuthorizations: (string | null)[] = [];
const roomTokenBodies: Record<string, unknown>[] = [];

/** The Room Tokens the backend issued in the current test, oldest first. */
export function roomTokensIssued(): readonly string[] {
  return issuedRoomTokens;
}

/** The `Authorization` header of every Room Token request, oldest first. */
export function roomTokenRequestAuthorizations(): readonly (string | null)[] {
  return roomTokenAuthorizations;
}

/** The JSON body of every Room Token request, oldest first. */
export function roomTokenRequestBodies(): readonly Record<string, unknown>[] {
  return roomTokenBodies;
}

const roomTokenModesAsked: string[] = [];

/** The kind of Conversation each Room Token request asked for, oldest first. */
export function roomTokenModes(): readonly string[] {
  return roomTokenModesAsked;
}

const roomTokenLessonsAsked: string[] = [];

/** The lesson of each Room Token request that named one, oldest first. */
export function roomTokenLessons(): readonly string[] {
  return roomTokenLessonsAsked;
}

const roomTokenChoicesAsked: string[] = [];

/** Which sentences each Room Token request that chose some asked for. */
export function roomTokenChoices(): readonly string[] {
  return roomTokenChoicesAsked;
}

const roomTokenCharactersAsked: (string | null)[] = [];

/** The character each Room Token request named, oldest first. */
export function roomTokenCharacters(): readonly (string | null)[] {
  return roomTokenCharactersAsked;
}

/** The backend's `/api` endpoints, as the browser sees them. */
export const backend = setupServer(
  ...authHandlers,
  ...adminHandlers,
  ...conversationHandlers,
  ...catalogHandlers,
  // No limit, unless a test says otherwise.
  http.get('/api/talk-time', () => HttpResponse.json({ leftSeconds: null })),
  // Nothing taught yet, unless a test says otherwise.
  http.get('/api/lessons/mine', () => HttpResponse.json({ lessons: [] })),
  http.get('/api/learner/progress', () =>
    HttpResponse.json({ lessons: [], missed: [], level: null }),
  ),
  http.get('/api/learner/lessons', () => HttpResponse.json({ lessons: [] })),
  http.get('/api/learner/items', () => HttpResponse.json({ items: [] })),
  http.get('/api/learner/practice', () =>
    HttpResponse.json({ suggestion: null }),
  ),
  http.post('/api/token', async ({ request }) => {
    roomTokenModesAsked.push(
      new URL(request.url).searchParams.get('mode') ?? 'lesson',
    );
    roomTokenCharactersAsked.push(
      new URL(request.url).searchParams.get('character'),
    );
    const lessonId = new URL(request.url).searchParams.get('lessonId');
    if (lessonId !== null) {
      roomTokenLessonsAsked.push(lessonId);
    }
    const only = new URL(request.url).searchParams.get('only');
    if (only !== null) {
      roomTokenChoicesAsked.push(only);
    }
    roomTokenBodies.push((await request.json()) as Record<string, unknown>);
    const authorization = request.headers.get('Authorization');
    roomTokenAuthorizations.push(authorization);
    // The Conversation page's own specs render it without an AuthProvider,
    // so a request without an Auth Token gets a Room Token here.
    const refusal =
      authorization === null
        ? undefined
        : refusalOfAuthorization(authorization);
    if (refusal !== undefined) {
      return refusal;
    }
    const participantToken = roomToken(
      `conversation-${String(issuedRoomTokens.length + 1)}`,
    );
    issuedRoomTokens.push(participantToken);
    return HttpResponse.json(
      { server_url: TEST_LIVEKIT_URL, participant_token: participantToken },
      { status: 201 },
    );
  }),
);

export function resetBackend(): void {
  backend.resetHandlers();
  issuedRoomTokens.length = 0;
  roomTokenAuthorizations.length = 0;
  roomTokenBodies.length = 0;
  roomTokenModesAsked.length = 0;
  roomTokenLessonsAsked.length = 0;
  roomTokenChoicesAsked.length = 0;
  roomTokenCharactersAsked.length = 0;
  resetAuthBackend();
  resetAdminBackend();
  resetConversationsBackend();
}

let requestsInFlight = 0;
backend.events.on('request:start', () => {
  requestsInFlight += 1;
});
backend.events.on('request:end', () => {
  requestsInFlight -= 1;
});

/**
 * Waits until the backend has answered every request sent so far. The page
 * sends some in the background, and one can outlive it; waiting keeps that
 * request from meeting the next test's handlers.
 */
export async function allRequestsAnswered(): Promise<void> {
  // A request sent a moment ago reaches the backend after pending microtasks.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await vi.waitFor(() => {
    if (requestsInFlight > 0) {
      throw new Error(
        `${String(requestsInFlight)} requests are waiting for the backend`,
      );
    }
  });
}
