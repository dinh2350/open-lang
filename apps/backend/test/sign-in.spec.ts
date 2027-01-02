import { authResponseSchema, errorResponseSchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { verifyAuthToken } from './support/auth-tokens.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { PASSWORD, registerUser } from './support/users.js';

describe('POST /api/auth/sign-in', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await startTestApp();
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  function signIn(body: object) {
    return request(app.getHttpServer()).post('/api/auth/sign-in').send(body);
  }

  it('returns an Auth Token and the User for the right email and password', async () => {
    const registered = await registerUser(app, 'ada@example.test', PASSWORD);

    const response = await signIn({
      email: 'ada@example.test',
      password: PASSWORD,
    });

    expect(response.status).toBe(200);
    const { authToken, user } = authResponseSchema.parse(response.body);
    expect(user).toEqual(registered.user);
    await expect(verifyAuthToken(authToken)).resolves.toMatchObject({
      sub: registered.user.id,
      role: 'member',
    });
  });

  it('deletes the refresh tokens of the User that are past their time', async () => {
    const { user } = await registerUser(app, 'ada@example.test', PASSWORD);
    const { user: grace } = await registerUser(app, 'grace@example.test');
    const tokens = app.get(PrismaService).refreshToken;
    await tokens.deleteMany();
    await tokens.createMany({
      data: [
        { userId: user.id, tokenHash: 'old', expiresAt: new Date(0) },
        { userId: grace.id, tokenHash: 'hers', expiresAt: new Date(0) },
      ],
    });

    await signIn({ email: 'ada@example.test', password: PASSWORD });

    const left = await tokens.findMany({ orderBy: { createdAt: 'asc' } });
    expect(left.map(({ tokenHash }) => tokenHash)).not.toContain('old');
    expect(new Set(left.map(({ userId }) => userId))).toEqual(
      new Set([user.id, grace.id]),
    );
    expect(left).toHaveLength(2);
  });

  it('accepts the email in any case', async () => {
    await registerUser(app, 'ada@example.test', PASSWORD);

    const response = await signIn({
      email: 'Ada@Example.TEST',
      password: PASSWORD,
    });

    expect(response.status).toBe(200);
  });

  it('gives a wrong password and an unknown email the same generic 401', async () => {
    await registerUser(app, 'ada@example.test', PASSWORD);

    const wrongPassword = await signIn({
      email: 'ada@example.test',
      password: 'not the right password',
    });
    const unknownEmail = await signIn({
      email: 'grace@example.test',
      password: PASSWORD,
    });

    expect(wrongPassword.status).toBe(401);
    expect(errorResponseSchema.parse(wrongPassword.body).message).toBe(
      'Sai email hoặc mật khẩu.',
    );
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('rejects a request without a password with 400', async () => {
    const response = await signIn({ email: 'ada@example.test', password: '' });

    expect(response.status).toBe(400);
    expect(errorResponseSchema.parse(response.body).message).toEqual([
      'password: Hãy nhập mật khẩu.',
    ]);
  });
});
