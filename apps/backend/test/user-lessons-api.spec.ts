import {
  type AuthResponse,
  userLessonListSchema,
  userLessonSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FakeLessonWriter,
  LESSON_WRITER,
  LessonWriterError,
} from '../src/learner/lesson-writer.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { learnerItemData } from './support/learner.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('/api/lessons/mine', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;
  let grace: AuthResponse;
  const writer = new FakeLessonWriter();

  beforeEach(async () => {
    app = await startTestApp({}, (builder) =>
      builder.overrideProvider(LESSON_WRITER).useValue(writer),
    );
    ada = await registerUser(app, 'ada@example.test');
    grace = await registerUser(app, 'grace@example.test');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  const write = (authToken: string, body: object) =>
    request(app.getHttpServer())
      .post('/api/lessons/mine')
      .auth(authToken, { type: 'bearer' })
      .send(body);

  const listOf = async (authToken: string) => {
    const response = await request(app.getHttpServer())
      .get('/api/lessons/mine')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return userLessonListSchema.parse(response.body).lessons;
  };

  const remove = (authToken: string, id: string) =>
    request(app.getHttpServer())
      .delete(`/api/lessons/mine/${id}`)
      .auth(authToken, { type: 'bearer' });

  it('writes a lesson for the User and lists it, newest first', async () => {
    expect((await write(ada.authToken, { goal: 'họp' })).status).toBe(201);
    const response = await write(ada.authToken, { goal: 'nghỉ phép' });

    expect(response.status).toBe(201);
    const created = userLessonSchema.parse(response.body);
    expect(created.id).toMatch(/^mine-/);
    const lessons = await listOf(ada.authToken);
    expect(lessons.map(({ title }) => title)).toEqual([
      'Bài về nghỉ phép',
      'Bài về họp',
    ]);
  });

  it('gives the writer the items the User forgets most', async () => {
    const write_ = vi.spyOn(writer, 'write');
    const prisma = app.get(PrismaService);
    for (const [english, lapses] of [
      ['often', 3],
      ['never', 0],
    ] as const) {
      await prisma.learnerItem.create({
        data: learnerItemData(ada.user.id, {
          english,
          key: english,
          lapses,
        }),
      });
    }

    expect((await write(ada.authToken, {})).status).toBe(201);

    expect(write_).toHaveBeenCalledWith({
      goal: '',
      weak: [
        { english: 'often', meaning: 'hạn chót' },
        { english: 'never', meaning: 'hạn chót' },
      ],
    });
  });

  it("keeps one User's lessons from another, to read or delete", async () => {
    const response = await write(ada.authToken, { goal: 'họp' });
    const { id } = userLessonSchema.parse(response.body);

    expect(await listOf(grace.authToken)).toEqual([]);
    expect((await remove(grace.authToken, id)).status).toBe(404);
    expect((await remove(ada.authToken, id)).status).toBe(204);
    expect(await listOf(ada.authToken)).toEqual([]);
  });

  it('saves nothing when the model fails, and says so', async () => {
    vi.spyOn(writer, 'write').mockRejectedValue(new LessonWriterError('down'));

    expect((await write(ada.authToken, { goal: 'họp' })).status).toBe(502);

    expect(await listOf(ada.authToken)).toEqual([]);
  });

  it('refuses a goal over 200 characters', async () => {
    expect((await write(ada.authToken, { goal: 'a'.repeat(201) })).status).toBe(
      400,
    );
  });

  it('stops at 20 lessons', async () => {
    for (let n = 0; n < 20; n += 1) {
      expect((await write(ada.authToken, {})).status).toBe(201);
    }

    expect((await write(ada.authToken, {})).status).toBe(409);
  });

  it('needs a signed-in User', async () => {
    expect(
      (await request(app.getHttpServer()).get('/api/lessons/mine')).status,
    ).toBe(401);
  });
});
