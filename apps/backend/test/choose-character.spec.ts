import { CHARACTERS, userSchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('PATCH /api/auth/me (the character who teaches)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await startTestApp();
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  const choose = (authToken: string, body: object) =>
    request(app.getHttpServer())
      .patch('/api/auth/me')
      .send(body)
      .auth(authToken, { type: 'bearer' });

  async function characterOf(authToken: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .get('/api/auth/me')
      .auth(authToken, { type: 'bearer' });
    return userSchema.parse(response.body).character;
  }

  it('starts everyone with Maya', async () => {
    const { user } = await registerUser(app);

    expect(user.character).toBe('maya');
  });

  it.each(CHARACTERS.map(({ id }) => id))('keeps %s', async (character) => {
    const { authToken, user } = await registerUser(app);

    const response = await choose(authToken, { character });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...user, character });
    expect(await characterOf(authToken)).toBe(character);
  });

  it('changes nobody else', async () => {
    const ada = await registerUser(app);
    const grace = await registerUser(app, 'grace@example.test');

    await choose(ada.authToken, { character: 'kenji' });

    expect(await characterOf(grace.authToken)).toBe('maya');
  });

  it.each([{ character: '../secret' }, {}])(
    'rejects %j and keeps the choice',
    async (body) => {
      const { authToken } = await registerUser(app);

      expect((await choose(authToken, body)).status).toBe(400);
      expect(await characterOf(authToken)).toBe('maya');
    },
  );

  it('changes only the character', async () => {
    const { authToken } = await registerUser(app);

    await choose(authToken, { character: 'omar', role: 'admin' });

    const user = await app.get(PrismaService).user.findFirstOrThrow();
    expect(user).toMatchObject({ character: 'omar', role: 'member' });
  });

  it('returns 401 without an Auth Token', async () => {
    const response = await request(app.getHttpServer())
      .patch('/api/auth/me')
      .send({ character: 'kenji' });

    expect(response.status).toBe(401);
  });

  it('gives Maya for a character the app no longer has', async () => {
    const { authToken } = await registerUser(app);
    await app
      .get(PrismaService)
      .user.updateMany({ data: { character: 'retired' } });

    expect(await characterOf(authToken)).toBe('maya');
  });
});
