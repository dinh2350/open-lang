import {
  authResponseSchema,
  errorResponseSchema,
  pendingIdentitySchema,
  socialProvidersResponseSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  Browser,
  type FakeProviders,
  fakeSocialProviders,
  SOCIAL_ENV,
} from './support/social-providers.js';
import { refreshCookieSetBy } from './support/refresh-cookies.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { PASSWORD, registerUser } from './support/users.js';

const PENDING = '/api/auth/pending-identity';
const ADA = { id: 'ada-at-provider', email: 'ada@example.test' };
const messageOf = (response: { body: unknown }) =>
  errorResponseSchema.parse(response.body).message;

describe('Signing in with Google or Facebook', () => {
  let app: INestApplication<App>;
  let fake: FakeProviders;
  let browser: Browser;

  beforeEach(async () => {
    app = await startTestApp(SOCIAL_ENV);
    fake = fakeSocialProviders(ADA);
    browser = new Browser(app);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    await stopTestApp(app);
  });

  const pending = async () =>
    pendingIdentitySchema.parse((await browser.get(PENDING)).body);

  const lock = (email: string) =>
    app
      .get(PrismaService)
      .user.update({ where: { email }, data: { locked: true } });

  describe('the button', () => {
    it('takes the person to Google, asking for their id and email only', async () => {
      const consent = await browser.leaveFor('google');

      expect(consent.origin + consent.pathname).toBe(
        'https://accounts.google.com/o/oauth2/v2/auth',
      );
      expect(Object.fromEntries(consent.searchParams)).toMatchObject({
        client_id: 'google-client',
        redirect_uri: 'https://open-lang.test/api/auth/social/google/callback',
        response_type: 'code',
        scope: 'openid email',
        code_challenge_method: 'S256',
        prompt: 'select_account',
      });
      expect(consent.searchParams.get('state')).toMatch(/.{20,}/);
      expect(consent.searchParams.get('nonce')).toMatch(/.{20,}/);
    });

    it('takes the person to Facebook, asking for their id and email only', async () => {
      const consent = await browser.leaveFor('facebook');

      expect(consent.host).toBe('www.facebook.com');
      expect(consent.pathname).toMatch(/^\/v[\d.]+\/dialog\/oauth$/);
      expect(Object.fromEntries(consent.searchParams)).toMatchObject({
        client_id: 'facebook-app',
        redirect_uri:
          'https://open-lang.test/api/auth/social/facebook/callback',
        scope: 'public_profile,email',
      });
      expect(consent.searchParams.get('state')).toMatch(/.{20,}/);
    });

    it('keeps the attempt in a cookie scripts cannot read and the way back can', async () => {
      const response = await browser.get('/api/auth/social/google');

      const cookie = response.get('Set-Cookie')?.join() ?? '';
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Path=/api/auth');
    });

    it('is no way in for a provider we do not know', async () => {
      const response = await browser.get('/api/auth/social/twitter');

      expect(response.status).toBe(404);
    });
  });

  describe.each(['google', 'facebook'] as const)('with %s', (provider) => {
    it('registers a new person without a password, and takes them to the app', async () => {
      const back = await browser.continueWith(provider);

      expect(back.status).toBe(302);
      expect(back.get('Location')).toBe('/');
      const refreshed = await browser.post('/api/auth/refresh');
      expect(authResponseSchema.parse(refreshed.body).user).toMatchObject({
        email: ADA.email,
        role: 'member',
      });
      const password = await browser.post('/api/auth/sign-in', {
        email: ADA.email,
        password: PASSWORD,
      });
      expect(password.status).toBe(401);
    });

    it('signs them in the next time, even with another email at the provider', async () => {
      await browser.continueWith(provider);
      fake.person = { ...ADA, email: 'ada.new@example.test' };
      const another = new Browser(app);

      const back = await another.continueWith(provider);

      expect(back.get('Location')).toBe('/');
      const refreshed = await another.post('/api/auth/refresh');
      expect(authResponseSchema.parse(refreshed.body).user.email).toBe(
        ADA.email,
      );
    });

    it('sends the code with our secret, to the address it was given for', async () => {
      await browser.continueWith(provider);

      expect(Object.fromEntries(fake.tokenRequests[0] ?? [])).toMatchObject({
        grant_type: 'authorization_code',
        client_secret: `${provider}-secret`,
        redirect_uri: `https://open-lang.test/api/auth/social/${provider}/callback`,
      });
    });

    it('links an account with the same email after its password', async () => {
      const { user } = await registerUser(app, ADA.email);

      const back = await browser.continueWith(provider);

      expect(back.get('Location')).toBe('/finish-sign-in');
      expect((await pending()).waysIn).toEqual(['password']);
      const wrong = await browser.post(`${PENDING}/link`, {
        email: ADA.email,
        password: 'not the right password',
      });
      expect(wrong.status).toBe(401);

      const linked = await browser.post(`${PENDING}/link`, {
        email: ADA.email,
        password: PASSWORD,
      });
      expect(linked.status).toBe(200);
      expect(authResponseSchema.parse(linked.body).user.id).toBe(user.id);
      expect(
        (await new Browser(app).continueWith(provider)).get('Location'),
      ).toBe('/');
    });

    it('turns a Locked User away', async () => {
      await browser.continueWith(provider);
      await lock(ADA.email);

      const back = await new Browser(app).continueWith(provider);

      expect(back.get('Location')).toBe('/sign-in?error=locked');
      expect(back.get('Set-Cookie')?.join() ?? '').not.toContain(
        'refresh_token=',
      );
    });

    it('says so when the person cancels', async () => {
      const consent = await browser.leaveFor(provider);

      const back = await browser.comeBack(provider, consent, {
        error: 'access_denied',
      });

      expect(back.get('Location')).toBe('/sign-in?error=cancelled');
      expect(fake.tokenRequests).toEqual([]);
    });

    it('refuses an answer whose state is not the one we sent', async () => {
      const consent = await browser.leaveFor(provider);

      const back = await browser.comeBack(provider, consent, {
        state: 'state-of-somebody-else',
      });

      expect(back.get('Location')).toBe('/sign-in?error=failed');
      expect(fake.tokenRequests).toEqual([]);
    });

    it('refuses an answer in a browser that did not ask', async () => {
      const consent = await browser.leaveFor(provider);

      const back = await new Browser(app).comeBack(provider, consent);

      expect(back.get('Location')).toBe('/sign-in?error=failed');
    });

    it('refuses an answer more than 10 minutes late', async () => {
      const consent = await browser.leaveFor(provider);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 10 * 60_000 + 1000);

      const back = await browser.comeBack(provider, consent);

      expect(back.get('Location')).toBe('/sign-in?error=failed');
    });

    it('says so when the provider is down', async () => {
      const consent = await browser.leaveFor(provider);
      fake.isDown = true;

      const back = await browser.comeBack(provider, consent);

      expect(back.get('Location')).toBe('/sign-in?error=failed');
    });
  });

  it.each([
    ['for another app', { aud: 'another-client' }],
    ['from another issuer', { iss: 'https://accounts.example.test' }],
    ['that answers another attempt', { nonce: 'another-nonce' }],
    ['that has expired', { exp: 1 }],
  ])("refuses Google's ID token %s", async (_case, claims) => {
    fake.claims = claims;

    const back = await browser.continueWith('google');

    expect(back.get('Location')).toBe('/sign-in?error=failed');
  });

  it('does not take the answer of one provider for that of the other', async () => {
    const consent = await browser.leaveFor('google');

    const back = await browser.comeBack('facebook', consent);

    expect(back.get('Location')).toBe('/sign-in?error=failed');
  });

  it('asks for the email when the provider gives none', async () => {
    fake.person = { id: 'phone-only' };
    await browser.continueWith('facebook');
    expect(await pending()).toMatchObject({ email: null, waysIn: [] });

    const without = await browser.post(`${PENDING}/register`);
    expect(without.status).toBe(400);
    expect(messageOf(without)).toBe('Hãy nhập đúng địa chỉ email.');

    const response = await browser.post(`${PENDING}/register`, {
      email: ' Ada@Example.test ',
    });
    expect(authResponseSchema.parse(response.body).user.email).toBe(ADA.email);
  });

  it('takes an email Google has not verified as none', async () => {
    fake.person = { ...ADA, isEmailVerified: false };
    await browser.continueWith('google');

    expect((await pending()).email).toBeNull();
  });

  it('names the other provider when the email came in with that one', async () => {
    await browser.continueWith('google');
    fake.person = { ...ADA, id: 'ada-at-facebook' };
    await browser.continueWith('facebook');

    expect((await pending()).waysIn).toEqual(['google']);
    const response = await browser.post(`${PENDING}/register`);
    expect(response.status).toBe(409);
    expect(messageOf(response)).toBe('Email này đã có tài khoản.');
  });

  it('links one account of a provider to a User, not two', async () => {
    await registerUser(app, ADA.email);
    const credentials = { email: ADA.email, password: PASSWORD };
    await browser.continueWith('google');
    await browser.post(`${PENDING}/link`, credentials);
    fake.person = { ...ADA, id: 'another-google-account' };
    await browser.continueWith('google');

    const response = await browser.post(`${PENDING}/link`, credentials);

    expect(response.status).toBe(409);
  });

  it('does not link to a Locked User', async () => {
    await registerUser(app, ADA.email);
    await lock(ADA.email);
    await browser.continueWith('google');

    const response = await browser.post(`${PENDING}/link`, {
      email: ADA.email,
      password: PASSWORD,
    });

    expect(response.status).toBe(403);
  });

  it('has nothing to finish without an identity, or once it is used', async () => {
    expect((await browser.get(PENDING)).status).toBe(404);
    expect((await browser.post(`${PENDING}/register`)).status).toBe(404);

    fake.person = { id: 'phone-only' };
    await browser.continueWith('facebook');
    await browser.post(`${PENDING}/register`, { email: ADA.email });

    expect((await browser.get(PENDING)).status).toBe(404);
  });

  it('limits guesses at the password while linking', async () => {
    await registerUser(app, ADA.email);
    await browser.continueWith('google');
    const guess = () =>
      browser.post(`${PENDING}/link`, {
        email: ADA.email,
        password: 'not the right password',
      });
    for (let attempt = 1; attempt <= 5; attempt += 1) await guess();

    expect((await guess()).status).toBe(429);
  });
});

describe('An account with a password and the email of a Google account', () => {
  const GMAIL = { id: 'ada-at-google', email: 'ada@gmail.com' };
  let app: INestApplication<App>;
  let fake: FakeProviders;

  beforeEach(async () => {
    app = await startTestApp(SOCIAL_ENV);
    fake = fakeSocialProviders(GMAIL);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await stopTestApp(app);
  });

  const change = (data: { locked?: boolean; role?: 'admin' }) =>
    app
      .get(PrismaService)
      .user.update({ where: { email: fake.person.email }, data });

  const signInWithPassword = (browser: Browser) =>
    browser.post('/api/auth/sign-in', {
      email: fake.person.email,
      password: PASSWORD,
    });

  it.each([
    ['a Gmail address', GMAIL.email, {}],
    ['an address of a Google Workspace', ADA.email, { hd: 'example.test' }],
  ])(
    'goes to the person Google vouches for, with %s',
    async (_case, email, claims) => {
      fake.person = { ...GMAIL, email };
      fake.claims = claims;
      const { user } = await registerUser(app, email);
      const browser = new Browser(app);

      const back = await browser.continueWith('google');

      expect(back.get('Location')).toBe('/');
      const refreshed = await browser.post('/api/auth/refresh');
      expect(authResponseSchema.parse(refreshed.body).user.id).toBe(user.id);
    },
  );

  it('shuts out whoever made it: the password and the sessions end', async () => {
    await registerUser(app, GMAIL.email);
    const maker = new Browser(app);
    expect((await signInWithPassword(maker)).status).toBe(200);

    await new Browser(app).continueWith('google');

    expect((await maker.post('/api/auth/refresh')).status).toBe(401);
    expect((await signInWithPassword(maker)).status).toBe(401);
  });

  it.each([
    [
      'an Admin has it',
      async () => {
        await change({ role: 'admin' });
      },
    ],
    [
      'Google does not host the address',
      async () => {
        await registerUser(app, ADA.email);
        fake.person = ADA;
      },
    ],
  ])('takes its password when %s', async (_case, arrange) => {
    await registerUser(app, GMAIL.email);
    await arrange();

    const back = await new Browser(app).continueWith('google');

    expect(back.get('Location')).toBe('/finish-sign-in');
    expect((await signInWithPassword(new Browser(app))).status).toBe(200);
  });

  it('takes its password when Facebook gives the address', async () => {
    await registerUser(app, GMAIL.email);

    const back = await new Browser(app).continueWith('facebook');

    expect(back.get('Location')).toBe('/finish-sign-in');
  });

  it('stays as it is when another way in was added', async () => {
    await new Browser(app).continueWith('facebook');

    const back = await new Browser(app).continueWith('google');

    expect(back.get('Location')).toBe('/finish-sign-in');
  });

  it('stays locked, with its password', async () => {
    await registerUser(app, GMAIL.email);
    await change({ locked: true });

    const back = await new Browser(app).continueWith('google');

    expect(back.get('Location')).toBe('/sign-in?error=locked');
    await change({ locked: false });
    expect((await signInWithPassword(new Browser(app))).status).toBe(200);
  });
});

describe('Registering through a provider with an INVITE_CODE', () => {
  const INVITE_CODE = 'hoc-cung-minh-2027';

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['google', 'facebook'] as const)(
    'asks a new person from %s for the code, and keeps the email of the provider',
    async (provider) => {
      const app = await startTestApp({ ...SOCIAL_ENV, INVITE_CODE });
      fakeSocialProviders(ADA);
      const browser = new Browser(app);

      const back = await browser.continueWith(provider);
      const identity = await browser.get(PENDING);
      const without = await browser.post(`${PENDING}/register`);
      const withCode = await browser.post(`${PENDING}/register`, {
        email: 'somebody.else@example.test',
        inviteCode: ` ${INVITE_CODE} `,
      });
      await stopTestApp(app);

      expect(back.get('Location')).toBe('/finish-sign-in');
      expect(pendingIdentitySchema.parse(identity.body)).toEqual({
        provider,
        email: ADA.email,
        waysIn: [],
      });
      expect(without.status).toBe(403);
      expect(messageOf(without)).toBe('Mã mời không đúng.');
      expect(withCode.status).toBe(201);
      expect(refreshCookieSetBy(withCode).value).toMatch(/\S/);
      expect(authResponseSchema.parse(withCode.body).user.email).toBe(
        ADA.email,
      );
    },
  );
});

describe('GET /api/auth/providers', () => {
  async function providersWith(env: Record<string, string>) {
    const app = await startTestApp(env);
    const browser = new Browser(app);
    const list = await browser.get('/api/auth/providers');
    const facebook = await browser.get('/api/auth/social/facebook');
    await stopTestApp(app);
    return {
      providers: socialProvidersResponseSchema.parse(list.body).providers,
      facebookStatus: facebook.status,
    };
  }

  it('lists the providers the backend has keys for, Google first', async () => {
    expect(await providersWith(SOCIAL_ENV)).toEqual({
      providers: ['google', 'facebook'],
      facebookStatus: 302,
    });
  });

  it('leaves out a provider without keys, which is then no way in', async () => {
    expect(
      await providersWith({
        ...SOCIAL_ENV,
        FACEBOOK_APP_ID: '',
        FACEBOOK_APP_SECRET: '',
      }),
    ).toEqual({ providers: ['google'], facebookStatus: 404 });
  });

  it('lists none when nothing is set up', async () => {
    expect(await providersWith({})).toEqual({
      providers: [],
      facebookStatus: 404,
    });
  });
});
