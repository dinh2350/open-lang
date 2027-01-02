import {
  type AuthResponse,
  habitSchema,
  progressSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ingestTurn, startConversation } from './support/conversations.js';
import { learnerItemData } from './support/learner.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const DAY = 86_400_000;

describe('GET /api/learner/progress', () => {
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

  async function lesson(
    user: AuthResponse['user'],
    room: string,
    daysAgo: number,
  ): Promise<void> {
    await startConversation(app, user, room);
    const start = Date.now() - daysAgo * DAY;
    await ingestTurn(app, room, {
      itemId: 'a',
      role: 'user',
      text: 'Hello.',
      startedAt: new Date(start).toISOString(),
      endedAt: new Date(start + 30_000).toISOString(),
    });
    await app.get(PrismaService).conversation.update({
      where: { roomName: room },
      data: { createdAt: new Date(start) },
    });
  }

  const progressOf = async (authToken: string) => {
    const response = await request(app.getHttpServer())
      .get('/api/learner/progress')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return progressSchema.parse(response.body);
  };

  it("lists the User's lessons of the last eight weeks with how long they spoke", async () => {
    await lesson(ada.user, 'room-new', 1);
    await lesson(ada.user, 'room-old', 70);
    await lesson(grace.user, 'room-grace', 1);

    const { lessons } = await progressOf(ada.authToken);

    expect(lessons.map(({ spokenSeconds }) => spokenSeconds)).toEqual([30]);
  });

  /** A level check of the User whose Report has these scores, or none. */
  async function levelCheck(
    user: AuthResponse['user'],
    room: string,
    daysAgo: number,
    score?: number,
  ): Promise<void> {
    await startConversation(app, user, room);
    const level = { expression: score, vocabulary: score, grammar: score };
    await app.get(PrismaService).conversation.update({
      where: { roomName: room },
      data: {
        mode: 'assessment',
        createdAt: new Date(Date.now() - daysAgo * DAY),
        report: {
          create: {
            status: 'ready',
            content: score === undefined ? { fluency: {} } : { level },
          },
        },
      },
    });
  }

  it("gives the scores of the User's latest level check that has them", async () => {
    await levelCheck(ada.user, 'room-first', 90, 2);
    await levelCheck(ada.user, 'room-second', 70, 4);
    await levelCheck(ada.user, 'room-unscored', 1);
    await levelCheck(grace.user, 'room-grace', 0, 5);

    const { level } = await progressOf(ada.authToken);

    expect(level).toEqual({ expression: 4, vocabulary: 4, grammar: 4 });
  });

  it('gives the lessons that were long enough, and whether there was any', async () => {
    const habitOf = async (authToken: string) => {
      const response = await request(app.getHttpServer())
        .get('/api/learner/habit')
        .auth(authToken, { type: 'bearer' });
      return habitSchema.parse(response.body);
    };
    expect(await habitOf(ada.authToken)).toEqual({
      hasStarted: false,
      lessons: [],
    });
    await lesson(ada.user, 'room-short', 1);
    await lesson(ada.user, 'room-long', 70);
    await lesson(grace.user, 'room-grace', 1);
    const prisma = app.get(PrismaService);
    const { createdAt } = await prisma.conversation.findUniqueOrThrow({
      where: { roomName: 'room-long' },
    });
    await ingestTurn(app, 'room-long', {
      itemId: 'b',
      role: 'agent',
      text: 'Bye.',
      startedAt: new Date(createdAt.getTime() + 170_000).toISOString(),
      endedAt: new Date(createdAt.getTime() + 180_000).toISOString(),
    });

    expect(await habitOf(ada.authToken)).toEqual({
      hasStarted: true,
      lessons: [{ createdAt: createdAt.toISOString(), durationSeconds: 180 }],
    });
  });

  it('gives no scores before a level check', async () => {
    await levelCheck(grace.user, 'room-grace', 0, 5);

    expect((await progressOf(ada.authToken)).level).toBeNull();
  });

  it('lists the items forgotten most, and none never forgotten', async () => {
    for (const [english, lapses] of [
      ['twice', 2],
      ['never', 0],
      ['often', 5],
    ] as const) {
      await app.get(PrismaService).learnerItem.create({
        data: learnerItemData(ada.user.id, { english, key: english, lapses }),
      });
    }

    const { missed } = await progressOf(ada.authToken);

    expect(missed.map(({ english }) => english)).toEqual(['often', 'twice']);
  });
});
