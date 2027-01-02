import { userSchema, type User } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { CatalogImporter } from '../src/catalog/catalog-importer.js';
import { addWorkPath, workFile } from './support/catalog.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('PATCH /api/auth/me (the learning path)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await startTestApp();
    const other = workFile();
    for (const [slug, kind] of [
      ['beginner', 'main'],
      ['idioms', 'extra'],
    ] as const) {
      const path = { ...other.path, slug, kind };
      await app.get(CatalogImporter).import({ ...other, path }, false);
    }
    await addWorkPath(app);
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  const change = (authToken: string, body: object) =>
    request(app.getHttpServer())
      .patch('/api/auth/me')
      .send(body)
      .auth(authToken, { type: 'bearer' });

  async function me(authToken: string): Promise<User> {
    const response = await request(app.getHttpServer())
      .get('/api/auth/me')
      .auth(authToken, { type: 'bearer' });
    return userSchema.parse(response.body);
  }

  it('starts everyone without a path', async () => {
    const { user } = await registerUser(app);

    expect(user).toMatchObject({ learningPath: null, selfLevel: null });
  });

  it('keeps the path and how well the User says they speak', async () => {
    const { authToken, user } = await registerUser(app);
    const choice = { learningPath: 'beginner', selfLevel: 'some' };

    const response = await change(authToken, choice);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...user, ...choice });
    expect(await me(authToken)).toEqual({ ...user, ...choice });
  });

  it('changes only what is sent', async () => {
    const { authToken, user } = await registerUser(app);
    await change(authToken, { learningPath: 'beginner', selfLevel: 'none' });

    await change(authToken, { learningPath: 'work' });
    await change(authToken, { character: 'kenji' });

    expect(await me(authToken)).toEqual({
      ...user,
      character: 'kenji',
      learningPath: 'work',
      selfLevel: 'none',
    });
  });

  it.each([
    { learningPath: 'pirate' },
    // Only a main path is followed.
    { learningPath: 'idioms' },
    { learningPath: null },
    { selfLevel: 'fluent' },
    { learningPath: 'work', selfLevel: 'fluent' },
  ])('rejects %j and keeps the choice', async (body) => {
    const { authToken } = await registerUser(app);

    expect((await change(authToken, body)).status).toBe(400);
    expect(await me(authToken)).toMatchObject({
      learningPath: null,
      selfLevel: null,
    });
  });

  it('refuses a path with nothing published', async () => {
    const { authToken } = await registerUser(app);
    await app
      .get(PrismaService)
      .catalogLesson.updateMany({ data: { status: 'draft' } });

    expect((await change(authToken, { learningPath: 'work' })).status).toBe(
      400,
    );
  });

  it('drops a choice the app can no longer read', async () => {
    const { authToken } = await registerUser(app);
    await change(authToken, { learningPath: 'work' });
    const prisma = app.get(PrismaService);
    await prisma.user.updateMany({ data: { selfLevel: 'retired' } });
    // A path that is deleted is no one's any more.
    await prisma.catalogLesson.deleteMany();
    await prisma.pathTopic.deleteMany();
    await prisma.pathStage.deleteMany();
    await prisma.learningPath.deleteMany();

    expect(await me(authToken)).toMatchObject({
      learningPath: null,
      selfLevel: null,
    });
  });
});
