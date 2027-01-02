import { type SocialProvider, socialProviderSchema } from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { minutes } from '@nestjs/throttler';
import { parseCookie } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { AUTH_ROUTES } from '../../routes.js';

/** How long a person has at the provider, and then to finish. */
const LIFETIME_MILLISECONDS = minutes(10);

const attemptSchema = z.object({
  provider: socialProviderSchema,
  state: z.string().min(1),
  nonce: z.string().min(1),
  codeVerifier: z.string().min(1),
});

/** What we sent a person to a provider with, to check the answer against. */
export type SocialAttempt = z.infer<typeof attemptSchema>;

const identitySchema = z.object({
  provider: socialProviderSchema,
  subject: z.string().min(1),
  email: z.string().nullable(),
});

/** Who a provider says a person is. */
export interface SocialIdentity {
  readonly provider: SocialProvider;
  /** The id of the person's account there, which never changes. */
  readonly subject: string;
  readonly email: string | null;
}

interface SignedCookie<Schema extends z.ZodType> {
  /** Also the audience of its token, so no other token passes for it. */
  readonly name: string;
  readonly schema: Schema;
  readonly options: CookieOptions;
}

const options = { httpOnly: true, secure: true, path: AUTH_ROUTES } as const;

const ATTEMPT: SignedCookie<typeof attemptSchema> = {
  name: 'social_attempt',
  schema: attemptSchema,
  // The provider sends the person back from its own site, and a Strict cookie
  // would stay behind.
  options: { ...options, sameSite: 'lax' },
};

const IDENTITY: SignedCookie<typeof identitySchema> = {
  name: 'pending_identity',
  schema: identitySchema,
  options: { ...options, sameSite: 'strict' },
};

/**
 * Keeps what the steps of a social sign-in need in cookies of the browser that
 * began it, signed with JWT_SECRET, so nobody can make one up.
 */
@Injectable()
export class SocialCookies {
  constructor(private readonly jwt: JwtService) {}

  setAttempt(response: Response, attempt: SocialAttempt): Promise<void> {
    return this.set(response, ATTEMPT, attempt);
  }

  /** The attempt this browser is on, which is over once it is read. */
  takeAttempt(
    request: Request,
    response: Response,
  ): Promise<SocialAttempt | null> {
    response.clearCookie(ATTEMPT.name, ATTEMPT.options);
    return this.read(request, ATTEMPT);
  }

  setIdentity(response: Response, identity: SocialIdentity): Promise<void> {
    return this.set(response, IDENTITY, identity);
  }

  identityOf(request: Request): Promise<SocialIdentity | null> {
    return this.read(request, IDENTITY);
  }

  clearIdentity(response: Response): void {
    response.clearCookie(IDENTITY.name, IDENTITY.options);
  }

  private async set(
    response: Response,
    cookie: SignedCookie<z.ZodType>,
    value: object,
  ): Promise<void> {
    const token = await this.jwt.signAsync(value, {
      audience: cookie.name,
      expiresIn: LIFETIME_MILLISECONDS / 1000,
    });
    response.cookie(cookie.name, token, {
      ...cookie.options,
      maxAge: LIFETIME_MILLISECONDS,
    });
  }

  /** Null for a cookie that is missing, late or not ours. */
  private async read<Schema extends z.ZodType>(
    request: Request,
    cookie: SignedCookie<Schema>,
  ): Promise<z.output<Schema> | null> {
    const token = parseCookie(request.headers.cookie ?? '')[cookie.name];
    const verified = await this.jwt
      .verifyAsync<object>(token ?? '', { audience: cookie.name })
      .catch(() => null);
    const value = cookie.schema.safeParse(verified);
    return value.success ? value.data : null;
  }
}
