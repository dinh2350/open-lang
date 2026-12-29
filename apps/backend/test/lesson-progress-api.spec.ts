import {
  type AuthResponse,
  lessonProgressListSchema,
  LESSONS,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConversationsService } from '../src/conversations/conversations.service.js';
import { at, ingestTurn } from './support/conversations.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const [lesson] = LESSONS;
const [first, second] = lesson.sentences.map(({ english }) => english);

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
    }: {
      user?: AuthResponse['user'];
      mode?: 'lesson' | 'review';
      lessonId?: string;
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
        endedAt: at(index * 10 + 5),
      });
    }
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
