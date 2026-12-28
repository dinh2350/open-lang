import { type AuthResponse, learnerItemListSchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const DAY = 86_400_000;

describe('GET /api/learner/items', () => {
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

  async function teach(
    userId: string,
    english: string,
    intervalDays: number,
    dueInDays: number,
  ): Promise<void> {
    const now = new Date();
    await app.get(PrismaService).learnerItem.create({
      data: {
        userId,
        kind: 'word',
        english,
        meaning: 'nghĩa',
        key: english,
        firstSeenAt: now,
        lastSeenAt: now,
        intervalDays,
        dueAt: new Date(now.getTime() + dueInDays * DAY),
      },
    });
  }

  const itemsOf = async (authToken: string) => {
    const response = await request(app.getHttpServer())
      .get('/api/learner/items')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return learnerItemListSchema.parse(response.body).items;
  };

  it('groups the User’s items into due, mastered and learning, soonest first', async () => {
    await teach(ada.user.id, 'mastered', 8, 3);
    await teach(ada.user.id, 'learning', 2, 2);
    await teach(ada.user.id, 'overdue', 8, -1);

    const items = await itemsOf(ada.authToken);

    expect(items.map(({ english, group }) => [english, group])).toEqual([
      ['overdue', 'due'],
      ['learning', 'learning'],
      ['mastered', 'mastered'],
    ]);
  });

  it('never returns another User’s items', async () => {
    await teach(grace.user.id, 'secret', 1, 0);

    expect(await itemsOf(ada.authToken)).toEqual([]);
  });

  it('refuses a request without an Auth Token', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/learner/items',
    );

    expect(response.status).toBe(401);
  });
});
