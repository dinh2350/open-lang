import { type AuthResponse, progressSchema } from '@open-lang/shared';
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
