import { userSchema, type User } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('PATCH /api/auth/me (the learning path)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await startTestApp();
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

    await change(authToken, { learningPath: 'office' });
    await change(authToken, { character: 'kenji' });

    expect(await me(authToken)).toEqual({
      ...user,
      character: 'kenji',
      learningPath: 'office',
      selfLevel: 'none',
    });
  });

  it.each([
    { learningPath: 'pirate' },
    { learningPath: null },
    { selfLevel: 'fluent' },
    { learningPath: 'office', selfLevel: 'fluent' },
  ])('rejects %j and keeps the choice', async (body) => {
    const { authToken } = await registerUser(app);

    expect((await change(authToken, body)).status).toBe(400);
    expect(await me(authToken)).toMatchObject({
      learningPath: null,
      selfLevel: null,
    });
  });

  it('asks again when the app no longer has the path', async () => {
    const { authToken } = await registerUser(app);
    await app.get(PrismaService).user.updateMany({
      data: { learningPath: 'retired', selfLevel: 'retired' },
    });

    expect(await me(authToken)).toMatchObject({
      learningPath: null,
      selfLevel: null,
    });
  });
});
