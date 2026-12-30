import { authResponseSchema, errorResponseSchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { verifyAuthToken } from './support/auth-tokens.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { PASSWORD } from './support/users.js';

describe('POST /api/auth/register', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await startTestApp();
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  function register(body: object) {
    return request(app.getHttpServer()).post('/api/auth/register').send(body);
  }

  it('creates a Member, signs them in, and returns 201 with an Auth Token and the User', async () => {
    const response = await register({
      email: 'ada@example.test',
      password: PASSWORD,
    });

    expect(response.status).toBe(201);
    const { authToken, user } = authResponseSchema.parse(response.body);
    expect(user).toEqual({
      id: expect.stringMatching(/\S/) as unknown,
      email: 'ada@example.test',
      role: 'member',
      character: 'maya',
      learningPath: null,
      selfLevel: null,
    });
    await expect(verifyAuthToken(authToken)).resolves.toMatchObject({
      sub: user.id,
      role: 'member',
    });
  });

  it('issues an Auth Token that expires 15 minutes after it was issued', async () => {
    const response = await register({
      email: 'ada@example.test',
      password: PASSWORD,
    });

    const { authToken } = authResponseSchema.parse(response.body);
    const claims = await verifyAuthToken(authToken);
    expect(claims.exp - claims.iat).toBe(15 * 60);
  });

  it('accepts any password of 12 characters, with no composition rules', async () => {
    const response = await register({
      email: 'ada@example.test',
      password: 'abcdefghijkl',
    });

    expect(response.status).toBe(201);
  });

  it.each([
    [
      'an invalid email',
      { email: 'ada.example.test', password: PASSWORD },
      'email: Hãy nhập đúng địa chỉ email.',
    ],
    [
      'a password shorter than 12 characters',
      { email: 'ada@example.test', password: 'abcdefghijk' },
      'password: Mật khẩu cần ít nhất 12 ký tự.',
    ],
  ])(
    'rejects %s with 400 and a clear validation error',
    async (_case, body, error) => {
      const response = await register(body);

      expect(response.status).toBe(400);
      expect(errorResponseSchema.parse(response.body).message).toEqual([error]);
    },
  );

  it('rejects an email that is already taken with 409', async () => {
    await register({ email: 'ada@example.test', password: PASSWORD });

    const response = await register({
      email: 'ada@example.test',
      password: 'another long password',
    });

    expect(response.status).toBe(409);
    expect(errorResponseSchema.parse(response.body).message).toBe(
      'Email này đã có tài khoản.',
    );
  });

  it('treats an email that differs only in case as taken', async () => {
    await register({ email: 'ada@example.test', password: PASSWORD });

    const response = await register({
      email: ' Ada@Example.TEST ',
      password: PASSWORD,
    });

    expect(response.status).toBe(409);
  });
});

describe('POST /api/auth/register with an INVITE_CODE', () => {
  const INVITE_CODE = 'hoc-cung-minh-2027';
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await startTestApp({ INVITE_CODE });
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  function register(body: object) {
    return request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'ada@example.test', password: PASSWORD, ...body });
  }

  it('registers a person who sends the code', async () => {
    expect((await register({ inviteCode: INVITE_CODE })).status).toBe(201);
  });

  it('accepts a code pasted with spaces around it', async () => {
    const response = await register({ inviteCode: ` ${INVITE_CODE}\n` });

    expect(response.status).toBe(201);
  });

  it.each([
    ['no code', {}],
    ['a blank code', { inviteCode: '' }],
    ['a wrong code', { inviteCode: 'hoc-cung-minh-2026' }],
    ['the code in other letter case', { inviteCode: 'Hoc-Cung-Minh-2027' }],
  ])('refuses %s with 403', async (_case, body) => {
    const response = await register(body);

    expect(response.status).toBe(403);
    expect(errorResponseSchema.parse(response.body).message).toBe(
      'Mã mời không đúng.',
    );
  });

  it('refuses a wrong code the same way when the email is taken, so it reveals no email', async () => {
    await register({ inviteCode: INVITE_CODE });

    const response = await register({ inviteCode: 'some-wrong-code' });

    expect(response.status).toBe(403);
  });
});
