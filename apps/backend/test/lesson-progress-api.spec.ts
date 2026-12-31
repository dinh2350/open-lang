import {
  type AuthResponse,
  lessonProgressListSchema,
  LESSONS,
  TOPIC_TESTS,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ConversationsService } from '../src/conversations/conversations.service.js';
import { at, ingestTurn } from './support/conversations.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const [lesson] = LESSONS;
const [first, second, third] = lesson.sentences.map(({ english }) => english);

describe('GET /api/learner/lessons', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;
  let grace: AuthResponse;

  beforeEach(async () => {
    app = await startTestApp();
    ada = await registerUser(app, 'ada@example.test');
    grace = await registerUser(app, 'grace@example.test');
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  async function conversation(
    room: string,
    turns: readonly (readonly ['agent' | 'user', string])[],
    {
      user = ada.user,
      mode = 'lesson' as const,
      lessonId = lesson.id,
      seconds = 0,
    }: {
      user?: AuthResponse['user'];
      mode?: 'lesson' | 'review';
      lessonId?: string;
      /** How long it lasts at least. */
      seconds?: number;
    } = {},
  ): Promise<void> {
    await app.get(ConversationsService).create(user, room, mode, lessonId);
    // Sent last first: the order is that of their times, not of arrival.
    for (const [index, [role, text]] of [...turns.entries()].reverse()) {
      await ingestTurn(app, room, {
        itemId: `item-${String(index)}`,
        role,
        text,
        startedAt: at(index * 10),
        endedAt: at(Math.max(index * 10 + 5, seconds)),
      });
    }
  }

  /** The day of the Conversation in the room, as the milestones give it. */
  async function dayOf(room: string): Promise<string> {
    const { createdAt } = await app
      .get(PrismaService)
      .conversation.findUniqueOrThrow({ where: { roomName: room } });
    return createdAt.toISOString();
  }

  async function progressOf(authToken: string) {
    const response = await request(app.getHttpServer())
      .get('/api/learner/lessons')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return lessonProgressListSchema.parse(response.body).lessons;
  }

  it('adds up what the User said alone over the sittings of a lesson', async () => {
    await conversation('room-1', [
      ['agent', 'Bạn nói sao?'],
      ['user', first],
      ['agent', `Nói theo mình: ${second}`],
      ['user', second],
    ]);
    expect(await progressOf(ada.authToken)).toEqual([
      { lessonId: lesson.id, said: [first] },
    ]);

    await conversation('room-2', [
      ['agent', 'Nhắc lại câu hôm trước nhé.'],
      ['user', second],
    ]);
    expect(await progressOf(ada.authToken)).toEqual([
      { lessonId: lesson.id, said: [first, second] },
    ]);
  });

  it('counts a lesson as learned after three minutes, whatever was said', async () => {
    await conversation('room-short', [['user', 'Hi']], { seconds: 179 });
    expect(await progressOf(ada.authToken)).toEqual([]);

    await conversation('room-long', [['user', 'Hi']], { seconds: 180 });
    await conversation('room-later', [['user', 'Hi']], { seconds: 180 });

    expect(await progressOf(ada.authToken)).toEqual([
      { lessonId: lesson.id, said: [], learnedAt: await dayOf('room-long') },
    ]);
  });

  it('counts a lesson as mastered on the day enough was said alone', async () => {
    await conversation('room-1', [['user', `${first} ${second}`]]);
    await conversation('room-2', [['user', third]]);
    await conversation('room-3', [['user', third]]);

    expect(await progressOf(ada.authToken)).toEqual([
      {
        lessonId: lesson.id,
        said: [first, second, third],
        masteredAt: await dayOf('room-2'),
      },
    ]);
  });

  it('does not count a topic test as learned for the time spent on it', async () => {
    await conversation('room-test', [['user', 'Hi']], {
      lessonId: TOPIC_TESTS[0].id,
      seconds: 200,
    });

    expect(await progressOf(ada.authToken)).toEqual([]);
  });

  it('keeps what was reached once the Conversations no longer show it', async () => {
    await conversation('room-1', [['user', `${first} ${second} ${third}`]], {
      seconds: 200,
    });
    const day = await dayOf('room-1');
    await progressOf(ada.authToken);
    await app.get(PrismaService).conversation.deleteMany();

    const kept = [
      { lessonId: lesson.id, said: [], learnedAt: day, masteredAt: day },
    ];
    expect(await progressOf(ada.authToken)).toEqual(kept);
    expect(await progressOf(ada.authToken)).toEqual(kept);
    expect(await progressOf(grace.authToken)).toEqual([]);
  });

  it("holds nothing of another User, a review or a lesson the catalog doesn't have", async () => {
    await conversation('room-grace', [['user', first]], { user: grace.user });
    await conversation('room-review', [['user', first]], { mode: 'review' });
    await conversation('room-gone', [['user', first]], { lessonId: 'gone' });

    expect(await progressOf(ada.authToken)).toEqual([]);
  });

  it('refuses a request without an Auth Token', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/learner/lessons',
    );

    expect(response.status).toBe(401);
  });
});
