import {
  type AuthResponse,
  learnerBriefSchema,
  roomTokenResponseSchema,
  TALK_TIME_USED_UP,
  talkTimeSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import { TokenVerifier } from 'livekit-server-sdk';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signInFirstAdmin } from './support/admins.js';
import { startTestApp, stopTestApp, testEnv } from './support/test-app.js';
import { registerUser } from './support/users.js';

/** 10:00 in the morning in Vietnam. */
const NOW = new Date('2027-01-05T03:00:00.000Z');
const minutesAgo = (minutes: number): Date =>
  new Date(NOW.getTime() - minutes * 60_000);

describe('The daily talk time', () => {
  let app: INestApplication<App>;
  let member: AuthResponse;
  let rooms = 0;

  async function start(limit: string | undefined): Promise<void> {
    app = await startTestApp({ DAILY_TALK_MINUTES: limit });
    member = await registerUser(app);
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  });

  afterEach(async () => {
    await stopTestApp(app);
    vi.useRealTimers();
  });

  /** A Conversation with a Turn every 2 minutes from `from` to `lastTurn`. */
  async function talked(
    from: Date,
    { lastTurn, ended }: { lastTurn?: Date; ended?: Date },
    userId = member.user.id,
  ): Promise<void> {
    rooms += 1;
    const turns = lastTurn === undefined ? [] : [from, lastTurn];
    await app.get(PrismaService).conversation.create({
      data: {
        userId,
        roomName: `room-${String(rooms)}`,
        createdAt: from,
        endedAt: ended ?? null,
        turns: {
          create: turns.map((startedAt, index) => ({
            itemId: `item-${String(index)}`,
            role: 'agent' as const,
            text: 'Chào bạn!',
            startedAt,
            endedAt: startedAt,
          })),
        },
      },
    });
  }

  async function leftSeconds(
    authToken = member.authToken,
  ): Promise<number | null> {
    const response = await request(app.getHttpServer())
      .get('/api/talk-time')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return talkTimeSchema.parse(response.body).leftSeconds;
  }

  const askForRoom = (authToken = member.authToken) =>
    request(app.getHttpServer())
      .post('/api/token')
      .auth(authToken, { type: 'bearer' })
      .send({});

  /** What the Agent is told of the time. */
  async function talkSecondsOf(body: unknown): Promise<number | undefined> {
    const { participant_token: token } = roomTokenResponseSchema.parse(body);
    const claims = await new TokenVerifier(
      testEnv.LIVEKIT_API_KEY,
      testEnv.LIVEKIT_API_SECRET,
    ).verify(token);
    const metadata = claims.roomConfig?.agents[0]?.metadata ?? '';
    return metadata === ''
      ? undefined
      : learnerBriefSchema.parse(JSON.parse(metadata)).talkSeconds;
  }

  it('is whole before the first Conversation, and the Agent is told of it', async () => {
    await start('10');

    expect(await leftSeconds()).toBe(600);
    const response = await askForRoom();
    expect(response.status).toBe(201);
    expect(await talkSecondsOf(response.body)).toBe(600);
  });

  it('runs from the first Turn to the end, silence included, over all Conversations of the day', async () => {
    await start('10');
    await talked(minutesAgo(60), {
      lastTurn: minutesAgo(59),
      ended: minutesAgo(57),
    });
    await talked(minutesAgo(30), {
      lastTurn: minutesAgo(28),
      ended: minutesAgo(28),
    });

    expect(await leftSeconds()).toBe(300);
    expect(await talkSecondsOf((await askForRoom()).body)).toBe(300);
  });

  it('counts nothing for a Conversation the Agent never spoke in', async () => {
    await start('10');
    await talked(minutesAgo(8), {});
    await talked(minutesAgo(60), { ended: minutesAgo(50) });

    expect(await leftSeconds()).toBe(600);
  });

  it('runs on while a Conversation does, and stops at the last Turn of one that went quiet without an end', async () => {
    await start('10');
    await talked(minutesAgo(4), { lastTurn: minutesAgo(1) });
    expect(await leftSeconds()).toBe(360);

    await talked(minutesAgo(40), { lastTurn: minutesAgo(38) });
    expect(await leftSeconds()).toBe(240);
  });

  it('is whole again at midnight in Vietnam', async () => {
    await start('10');
    // 23:50 the evening before, and 00:10 today.
    const evening = new Date('2027-01-04T16:50:00.000Z');
    const night = new Date('2027-01-04T17:10:00.000Z');
    await talked(evening, { lastTurn: evening, ended: night });
    expect(await leftSeconds()).toBe(600);

    await talked(night, {
      lastTurn: night,
      ended: new Date(night.getTime() + 60_000),
    });
    expect(await leftSeconds()).toBe(540);
  });

  it('once used up, refuses a room and records no Conversation', async () => {
    await start('10');
    await talked(minutesAgo(60), {
      lastTurn: minutesAgo(50),
      ended: minutesAgo(45),
    });

    expect(await leftSeconds()).toBe(0);
    const response = await askForRoom();
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ errorCode: TALK_TIME_USED_UP });
    expect(await app.get(PrismaService).conversation.count()).toBe(1);
  });

  it('counts less than half a minute as none', async () => {
    await start('10');
    await talked(minutesAgo(60), {
      lastTurn: minutesAgo(51),
      ended: new Date(minutesAgo(50).getTime() - 20_000),
    });

    expect(await leftSeconds()).toBe(0);
    expect((await askForRoom()).status).toBe(429);
  });

  it("does not count another User's Conversations", async () => {
    await start('10');
    const other = await registerUser(app, 'other@example.test');
    await talked(
      minutesAgo(60),
      { lastTurn: minutesAgo(50), ended: minutesAgo(45) },
      other.user.id,
    );

    expect(await leftSeconds()).toBe(600);
  });

  it('has no end for an Admin', async () => {
    await start('10');
    const admin = await signInFirstAdmin(app);
    await talked(
      minutesAgo(60),
      { lastTurn: minutesAgo(50), ended: minutesAgo(45) },
      admin.user.id,
    );

    expect(await leftSeconds(admin.authToken)).toBeNull();
    const response = await askForRoom(admin.authToken);
    expect(response.status).toBe(201);
    expect(await talkSecondsOf(response.body)).toBeUndefined();
  });

  it('has no end when no limit is set', async () => {
    await start(undefined);
    await talked(minutesAgo(90), {
      lastTurn: minutesAgo(50),
      ended: minutesAgo(45),
    });

    expect(await leftSeconds()).toBeNull();
    const response = await askForRoom();
    expect(response.status).toBe(201);
    expect(await talkSecondsOf(response.body)).toBeUndefined();
  });

  it('is told to signed-in Users only', async () => {
    await start('10');

    const response = await request(app.getHttpServer()).get('/api/talk-time');

    expect(response.status).toBe(401);
  });
});
