import type { SocialProvider } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import { parseSetCookie } from 'cookie';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';

const PUBLIC_URL = 'https://open-lang.test';

export const SOCIAL_ENV = {
  PUBLIC_URL,
  GOOGLE_SIGN_IN_CLIENT_ID: 'google-client',
  GOOGLE_SIGN_IN_CLIENT_SECRET: 'google-secret',
  FACEBOOK_APP_ID: 'facebook-app',
  FACEBOOK_APP_SECRET: 'facebook-secret',
} as const;

/** Who signs in at the provider. */
export interface Person {
  readonly id: string;
  readonly email?: string;
  readonly isEmailVerified?: boolean;
}

/** What the fake providers were asked, and what they should answer wrongly. */
export interface FakeProviders {
  person: Person;
  /** Changes to the claims of Google's ID token. */
  claims: Record<string, unknown>;
  isDown: boolean;
  /** The form of every token request. */
  readonly tokenRequests: URLSearchParams[];
}

const json = (body: object) => globalThis.Response.json(body);

function encoded(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/**
 * Stands in for the servers of Google and Meta, which the backend calls with
 * `fetch`. The code a provider gives is the nonce it was asked with.
 */
export function fakeSocialProviders(person: Person): FakeProviders {
  const fake: FakeProviders = {
    person,
    claims: {},
    isDown: false,
    tokenRequests: [],
  };

  function googleToken(form: URLSearchParams): object {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: 'https://accounts.google.com',
      aud: SOCIAL_ENV.GOOGLE_SIGN_IN_CLIENT_ID,
      sub: fake.person.id,
      email: fake.person.email,
      email_verified: fake.person.isEmailVerified ?? true,
      nonce: form.get('code'),
      iat: now,
      exp: now + 3600,
      ...fake.claims,
    };
    return {
      access_token: 'google-access',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: `${encoded({ alg: 'RS256' })}.${encoded(claims)}.c2lnbmF0dXJl`,
    };
  }

  vi.stubGlobal(
    'fetch',
    (
      input: string | URL,
      init: RequestInit = {},
    ): Promise<globalThis.Response> => {
      const url = new URL(input);
      if (fake.isDown) {
        return Promise.resolve(new globalThis.Response('', { status: 503 }));
      }
      const form = new URLSearchParams(
        init.body instanceof URLSearchParams ? init.body : undefined,
      );
      switch (`${url.host}${url.pathname.replace(/^\/v[\d.]+/, '')}`) {
        case 'oauth2.googleapis.com/token':
          fake.tokenRequests.push(form);
          return Promise.resolve(json(googleToken(form)));
        case 'graph.facebook.com/oauth/access_token':
          fake.tokenRequests.push(form);
          return Promise.resolve(
            json({
              access_token: 'facebook-access',
              token_type: 'bearer',
              expires_in: 5_000_000,
            }),
          );
        case 'graph.facebook.com/me': {
          const { id, email } = fake.person;
          const isAllowed =
            new Headers(init.headers).get('authorization') ===
            'Bearer facebook-access';
          return Promise.resolve(
            isAllowed
              ? json({ id, ...(email !== undefined && { email }) })
              : new globalThis.Response('', { status: 401 }),
          );
        }
        default:
          throw new Error(`Nobody stands in for ${url.href}`);
      }
    },
  );
  return fake;
}

/** A browser that keeps the cookies of the auth routes, as far as these tests need. */
export class Browser {
  private readonly cookies = new Map<string, string>();

  constructor(private readonly app: INestApplication<App>) {}

  get(path: string): Promise<Response> {
    return this.send(request(this.app.getHttpServer()).get(path));
  }

  post(path: string, body: object = {}): Promise<Response> {
    return this.send(request(this.app.getHttpServer()).post(path).send(body));
  }

  private async send(call: request.Test): Promise<Response> {
    const response = await call.set(
      'Cookie',
      [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    );
    for (const header of response.get('Set-Cookie') ?? []) {
      const { name, value = '' } = parseSetCookie(header);
      if (value === '') this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return response;
  }

  /** Presses the button of a provider; gives the address of its consent page. */
  async leaveFor(provider: SocialProvider): Promise<URL> {
    const response = await this.get(`/api/auth/social/${provider}`);
    return new URL(response.get('Location') ?? '');
  }

  /** Agrees on the consent page, and comes back. `changes` forges the answer. */
  comeBack(
    provider: SocialProvider,
    consent: URL,
    changes: Record<string, string> = {},
  ): Promise<Response> {
    const asked = consent.searchParams;
    const answer = new URLSearchParams({
      code: asked.get('nonce') ?? 'facebook-code',
      state: asked.get('state') ?? '',
      ...(provider === 'google' && { iss: 'https://accounts.google.com' }),
      ...changes,
    });
    return this.get(
      `/api/auth/social/${provider}/callback?${answer.toString()}`,
    );
  }

  /** The whole way there and back. */
  async continueWith(provider: SocialProvider): Promise<Response> {
    return this.comeBack(provider, await this.leaveFor(provider));
  }
}
