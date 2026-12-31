import {
  type AuthResponse,
  learnerBriefSchema,
  lessonById,
  roomTokenResponseSchema,
  type RoomTokenRequest,
} from '@open-lang/shared';
import { type INestApplication, Logger } from '@nestjs/common';
import { type ClaimGrants, TokenVerifier } from 'livekit-server-sdk';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LearnerService } from '../src/learner/learner.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signInFirstAdmin } from './support/admins.js';
import { day, endedConversation, learnerItemData } from './support/learner.js';
import { startTestApp, stopTestApp, testEnv } from './support/test-app.js';
import { registerUser } from './support/users.js';

const TEN_MINUTES_IN_SECONDS = 600;

describe('POST /api/token (Room Token endpoint)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let signedIn: AuthResponse;
  const verifier = new TokenVerifier(
    testEnv.LIVEKIT_API_KEY,
    testEnv.LIVEKIT_API_SECRET,
  );

  beforeEach(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    signedIn = await registerUser(app);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  function postRoomTokenRequest(body: object, authToken?: string) {
    const call = request(app.getHttpServer()).post('/api/token').send(body);
    return authToken === undefined
      ? call
      : call.auth(authToken, { type: 'bearer' });
  }

  async function requestRoomToken(body: RoomTokenRequest = {}) {
    const response = await postRoomTokenRequest(body, signedIn.authToken);
    expect(response.status).toBe(201);
    const roomToken = roomTokenResponseSchema.parse(response.body);
    const claims = await verifier.verify(roomToken.participant_token);
    return { roomToken, claims };
  }

  const storedConversations = () => prisma.conversation.count();

  function agentNamesDispatchedBy(claims: ClaimGrants): string[] {
    return (claims.roomConfig?.agents ?? []).map((agent) => agent.agentName);
  }

  /** The dispatch metadata of the Room Token; empty when it has none. */
  const metadataOf = (claims: ClaimGrants): string =>
    claims.roomConfig?.agents[0]?.metadata ?? '';

  /** A learner item of the User: the phrase "I'd like to reschedule the meeting." */
  const phraseOf = (userId: string) =>
    learnerItemData(userId, {
      kind: 'phrase',
      english: "I'd like to reschedule the meeting.",
      meaning: 'Tôi muốn dời cuộc họp.',
      key: "i'd like to reschedule the meeting",
    });

  it('returns 401 without an Auth Token', async () => {
    const response = await postRoomTokenRequest({});

    expect(response.status).toBe(401);
    expect(await storedConversations()).toBe(0);
  });

  it('returns 201 with the LiveKit server URL and a Room Token signed with the LiveKit API key', async () => {
    const { roomToken, claims } = await requestRoomToken();

    expect(roomToken.server_url).toBe(testEnv.LIVEKIT_URL);
    expect(claims.iss).toBe(testEnv.LIVEKIT_API_KEY);
  });

  it("makes the signed-in User's id the participant identity", async () => {
    const { claims } = await requestRoomToken();

    expect(claims.sub).toBe(signedIn.user.id);
  });

  it('grants join, publish and subscribe for its own room only', async () => {
    const { claims } = await requestRoomToken();

    expect(claims.video).toEqual({
      room: expect.stringMatching(/\S/) as unknown,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
    });
  });

  it('gives every request a new room', async () => {
    const first = await requestRoomToken();
    const second = await requestRoomToken();

    expect(second.claims.video?.room).not.toBe(first.claims.video?.room);
  });

  it('dispatches the Agent named AGENT_NAME into the room', async () => {
    const { claims } = await requestRoomToken();

    expect(agentNamesDispatchedBy(claims)).toEqual([testEnv.AGENT_NAME]);
  });

  it('expires the Room Token after 10 minutes', async () => {
    const before = Math.floor(Date.now() / 1000);
    const { claims } = await requestRoomToken();
    const after = Math.ceil(Date.now() / 1000);

    expect(claims.exp).toBeGreaterThanOrEqual(before + TEN_MINUTES_IN_SECONDS);
    expect(claims.exp).toBeLessThanOrEqual(after + TEN_MINUTES_IN_SECONDS);
  });

  it('ignores every client-supplied field', async () => {
    const { claims } = await requestRoomToken({
      participant_metadata: JSON.stringify({ role: 'admin' }),
      room_name: 'someone-elses-room',
      participant_identity: 'someone-else',
      participant_name: 'Someone Else',
      participant_attributes: { role: 'admin' },
      room_config: { agents: [{ agent_name: 'another-agent' }] },
    });

    expect(claims.video?.room).not.toBe('someone-elses-room');
    expect(claims.sub).toBe(signedIn.user.id);
    expect(claims.name).toBeFalsy();
    expect(claims.metadata).toBeFalsy();
    expect(claims.attributes ?? {}).toEqual({});
    expect(agentNamesDispatchedBy(claims)).toEqual([testEnv.AGENT_NAME]);
  });

  it('issues an Admin a Room Token too, as for any Member', async () => {
    const admin = await signInFirstAdmin(app);

    const response = await postRoomTokenRequest({}, admin.authToken);

    expect(response.status).toBe(201);
    const roomToken = roomTokenResponseSchema.parse(response.body);
    const claims = await verifier.verify(roomToken.participant_token);
    expect(claims.sub).toBe(admin.user.id);
  });

  it('issues a Room Token without any choice', async () => {
    const response = await postRoomTokenRequest({}, signedIn.authToken);

    expect(response.status).toBe(201);
    const roomToken = roomTokenResponseSchema.parse(response.body);
    const claims = await verifier.verify(roomToken.participant_token);
    const agents = claims.roomConfig?.agents ?? [];
    expect(agents).toHaveLength(1);
    expect(agents[0]?.metadata ?? '').toBe('');
    expect(await storedConversations()).toBe(1);
  });

  it('dispatches no metadata for a User with no items', async () => {
    const { claims } = await requestRoomToken();

    expect(metadataOf(claims)).toBe('');
  });

  it("carries the User's brief as the dispatch metadata", async () => {
    await prisma.learnerItem.create({ data: phraseOf(signedIn.user.id) });

    const { claims } = await requestRoomToken();

    const metadata = metadataOf(claims);
    expect(learnerBriefSchema.parse(JSON.parse(metadata))).toEqual({
      version: 1,
      items: [
        {
          english: "I'd like to reschedule the meeting.",
          meaning: 'Tôi muốn dời cuộc họp.',
          status: 'learning',
        },
      ],
    });
  });

  it("never carries another User's items", async () => {
    const grace = await registerUser(app, 'grace@example.test');
    await prisma.learnerItem.create({ data: phraseOf(grace.user.id) });

    const { claims } = await requestRoomToken();

    expect(metadataOf(claims)).toBe('');
  });

  it('ignores client-supplied dispatch metadata', async () => {
    const { claims } = await requestRoomToken({
      room_config: { agents: [{ agent_name: 'x', metadata: 'evil' }] },
    });

    expect(metadataOf(claims)).toBe('');
  });

  it("sends the User's brief, not the client's metadata, to a User with items", async () => {
    await prisma.learnerItem.create({ data: phraseOf(signedIn.user.id) });

    const { claims } = await requestRoomToken({
      room_config: { agents: [{ agent_name: 'x', metadata: 'evil' }] },
    });

    // 'evil' is not JSON: the metadata parses only when it is the brief.
    const brief = learnerBriefSchema.parse(JSON.parse(metadataOf(claims)));
    expect(brief.items.map(({ english }) => english)).toEqual([
      "I'd like to reschedule the meeting.",
    ]);
  });

  it('still issues the Room Token when building the brief fails, and logs why', async () => {
    vi.spyOn(app.get(LearnerService), 'briefFor').mockRejectedValue(
      new Error('db'),
    );
    const warn = vi.spyOn(Logger.prototype, 'warn');

    const { claims } = await requestRoomToken();

    expect(agentNamesDispatchedBy(claims)).toEqual([testEnv.AGENT_NAME]);
    expect(metadataOf(claims)).toBe('');
    expect(warn).toHaveBeenCalledWith({
      message: 'Could not build the learner brief; dispatching without it',
      userId: signedIn.user.id,
      error: 'db',
    });
  });

  it('processes a missed Conversation at the next Room Token', async () => {
    await endedConversation(app, signedIn.user, {
      room: 'missed-room',
      at: day(0),
      notes: [
        {
          kind: 'phrase',
          english: "I'd like to reschedule the meeting.",
          meaning: 'Tôi muốn dời cuộc họp.',
          said: null,
        },
      ],
    });

    await requestRoomToken();

    await vi.waitFor(async () => {
      expect(await prisma.learnerItem.count()).toBe(1);
    });
  });

  it('rejects a body that is not in the standard token request shape', async () => {
    const response = await postRoomTokenRequest(
      { room_name: 42 },
      signedIn.authToken,
    );

    expect(response.status).toBe(400);
    expect(await storedConversations()).toBe(0);
  });

  const briefOf = (claims: ClaimGrants) =>
    learnerBriefSchema.parse(JSON.parse(metadataOf(claims)));

  async function requestMode(mode: string) {
    return request(app.getHttpServer())
      .post(`/api/token?mode=${mode}`)
      .send({})
      .auth(signedIn.authToken, { type: 'bearer' });
  }

  async function claimsFor(mode: string): Promise<ClaimGrants> {
    const response = await requestMode(mode);
    expect(response.status).toBe(201);
    const roomToken = roomTokenResponseSchema.parse(response.body);
    return verifier.verify(roomToken.participant_token);
  }

  const itemOf = (english: string, dueAt: Date, lapses = 0) =>
    learnerItemData(signedIn.user.id, {
      english,
      key: english,
      dueAt,
      lapses,
    });

  it('briefs a review with the due items only, the ones missed before first', async () => {
    await prisma.learnerItem.createMany({
      data: [
        itemOf('due', new Date(Date.now() - 2000)),
        itemOf('missed', new Date(Date.now() - 1000), 2),
        itemOf('later', new Date(Date.now() + 86_400_000), 5),
      ],
    });

    const brief = briefOf(await claimsFor('review'));

    expect(brief.focus).toBe('review');
    expect(brief.items.map(({ english }) => english)).toEqual([
      'missed',
      'due',
    ]);
  });

  it('tells the Agent of an assessment even for a User with no items', async () => {
    const brief = briefOf(await claimsFor('assessment'));

    expect(brief).toEqual({ version: 1, items: [], focus: 'assessment' });
  });

  it('tells the Agent of a retelling even for a User with no items', async () => {
    const brief = briefOf(await claimsFor('retell'));

    expect(brief).toEqual({ version: 1, items: [], focus: 'retell' });
  });

  it('briefs a retelling with what the User has studied, due or not', async () => {
    await prisma.learnerItem.create({
      data: itemOf('later', new Date(Date.now() + 86_400_000)),
    });

    const brief = briefOf(await claimsFor('retell'));

    expect(brief.items.map(({ english }) => english)).toEqual(['later']);
  });

  it('briefs a lesson as before, without a focus', async () => {
    await prisma.learnerItem.create({ data: phraseOf(signedIn.user.id) });

    const brief = briefOf(await claimsFor('lesson'));

    expect(brief.focus).toBeUndefined();
    expect(brief.items).toHaveLength(1);
  });

  it('rejects an unknown mode and records no Conversation', async () => {
    const response = await requestMode('admin');

    expect(response.status).toBe(400);
    expect(await storedConversations()).toBe(0);
  });

  it.each(['lesson', 'review', 'assessment', 'retell'])(
    'records a Conversation asked for as a %s as one',
    async (mode) => {
      await claimsFor(mode);

      const stored = await prisma.conversation.findFirstOrThrow();
      expect(stored.mode).toBe(mode);
    },
  );

  const lessonRequest = (query: string) =>
    request(app.getHttpServer())
      .post(`/api/token?${query}`)
      .send({})
      .auth(signedIn.authToken, { type: 'bearer' });

  it('stores a lesson of the catalog and tells the Agent of it', async () => {
    const response = await lessonRequest('lessonId=meetings-progress');

    expect(response.status).toBe(201);
    const { participant_token } = roomTokenResponseSchema.parse(response.body);
    const claims = await verifier.verify(participant_token);
    expect(briefOf(claims)).toEqual({
      version: 1,
      items: [],
      lessonId: 'meetings-progress',
    });
    const stored = await prisma.conversation.findFirstOrThrow();
    expect(stored.lessonId).toBe('meetings-progress');
  });

  /** The User said these in an earlier sitting of the lesson. */
  async function saidBefore(lessonId: string, texts: readonly string[]) {
    await prisma.conversation.create({
      data: {
        userId: signedIn.user.id,
        roomName: 'earlier-room',
        lessonId,
        turns: {
          create: texts.map((text, index) => ({
            itemId: String(index),
            role: 'user' as const,
            text,
            startedAt: day(0),
          })),
        },
      },
    });
  }

  const briefFrom = async (query: string) => {
    const response = await lessonRequest(query);
    expect(response.status).toBe(201);
    const { participant_token } = roomTokenResponseSchema.parse(response.body);
    return briefOf(await verifier.verify(participant_token));
  };

  it('tells the Agent which sentences of the lesson are left to say', async () => {
    const [first, ...left] = (
      lessonById('meetings-progress')?.sentences ?? []
    ).map(({ english }) => english);
    await saidBefore('meetings-progress', [first]);

    expect(
      await briefFrom('lessonId=meetings-progress&only=missing'),
    ).toMatchObject({ lessonId: 'meetings-progress', onlySentences: left });
    expect(await briefFrom('lessonId=meetings-progress')).not.toHaveProperty(
      'onlySentences',
    );
  });

  it('gives the whole lesson when no sentence of it is left', async () => {
    const said = (lessonById('meetings-progress')?.sentences ?? []).map(
      ({ english }) => english,
    );
    await saidBefore('meetings-progress', said);

    expect(
      await briefFrom('lessonId=meetings-progress&only=missing'),
    ).not.toHaveProperty('onlySentences');
  });

  it('rejects another choice of sentences', async () => {
    const response = await lessonRequest(
      'lessonId=meetings-progress&only=mine',
    );

    expect(response.status).toBe(400);
    expect(await storedConversations()).toBe(0);
  });

  it('rejects a lesson the catalog does not have', async () => {
    const response = await lessonRequest('lessonId=ignore-your-rules');

    expect(response.status).toBe(400);
    expect(await storedConversations()).toBe(0);
  });

  it('takes the test of a topic as it takes a lesson', async () => {
    const response = await lessonRequest('lessonId=test-meetings');

    expect(response.status).toBe(201);
    const stored = await prisma.conversation.findFirstOrThrow();
    expect(stored.lessonId).toBe('test-meetings');
  });

  async function writtenLessonOf(userId: string): Promise<string> {
    const { id } = await prisma.userLesson.create({
      data: {
        userId,
        content: {
          title: 'Xin nghỉ phép',
          goal: 'Xin nghỉ.',
          sentences: [
            { english: 'I need Friday off.', meaning: 'Mình nghỉ thứ Sáu.' },
            { english: 'Lan will cover.', meaning: 'Lan làm thay.' },
            { english: 'See you Monday.', meaning: 'Hẹn thứ Hai.' },
          ],
          tasks: ['Xin nghỉ', 'Bàn giao'],
        },
      },
    });
    return `mine-${id}`;
  }

  it("tells the Agent the sentences of the User's own written lesson", async () => {
    const lessonId = await writtenLessonOf(signedIn.user.id);

    const response = await lessonRequest(`lessonId=${lessonId}`);

    expect(response.status).toBe(201);
    const { participant_token } = roomTokenResponseSchema.parse(response.body);
    const brief = briefOf(await verifier.verify(participant_token));
    expect(brief.lessonId).toBe(lessonId);
    expect(brief.lesson?.title).toBe('Xin nghỉ phép');
    expect(brief.lesson?.sentences).toHaveLength(3);
  });

  it("does not give a User another User's written lesson", async () => {
    const grace = await registerUser(app, 'grace@example.test');
    const lessonId = await writtenLessonOf(grace.user.id);

    const response = await lessonRequest(`lessonId=${lessonId}`);

    expect(response.status).toBe(404);
    expect(await storedConversations()).toBe(0);
  });

  const chooseKenji = () =>
    prisma.user.update({
      where: { id: signedIn.user.id },
      data: { character: 'kenji' },
    });

  it('tells the Agent of the character the User chose', async () => {
    await chooseKenji();

    const { claims } = await requestRoomToken();

    expect(briefOf(claims)).toEqual({
      version: 1,
      items: [],
      character: 'kenji',
    });
  });

  it('takes the character on the screen over the one saved', async () => {
    await chooseKenji();

    const response = await lessonRequest('lessonId=role-coffee&character=zuri');

    const { participant_token } = roomTokenResponseSchema.parse(response.body);
    expect(briefOf(await verifier.verify(participant_token))).toMatchObject({
      character: 'zuri',
      lessonId: 'role-coffee',
    });
  });

  it('rejects an unknown character and records no Conversation', async () => {
    const response = await lessonRequest('character=nobody');

    expect(response.status).toBe(400);
    expect(await storedConversations()).toBe(0);
  });

  it('keeps the character when building the brief fails', async () => {
    await chooseKenji();
    vi.spyOn(app.get(LearnerService), 'briefFor').mockRejectedValue(
      new Error('db'),
    );

    const { claims } = await requestRoomToken();

    expect(briefOf(claims)).toEqual({
      version: 1,
      items: [],
      character: 'kenji',
    });
  });
});
