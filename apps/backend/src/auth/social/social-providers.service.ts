import {
  emailSchema,
  SOCIAL_PROVIDERS,
  type SocialProvider,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oauth from 'openid-client';
import { z } from 'zod';
import type { BackendEnv } from '../../config/env.schema.js';
import { socialCallbackRoute } from '../../routes.js';
import type { SocialAttempt, SocialIdentity } from './social-cookies.js';

/** Who came back from a provider. */
export interface Arrival extends SocialIdentity {
  /** Whether the provider knows that the email is theirs now. */
  readonly ownsEmail: boolean;
}

/** From https://accounts.google.com/.well-known/openid-configuration. */
const GOOGLE: oauth.ServerMetadata = {
  issuer: 'https://accounts.google.com',
  authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  token_endpoint: 'https://oauth2.googleapis.com/token',
  jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
  authorization_response_iss_parameter_supported: true,
};

/** Meta's manual flow, which is OAuth without an ID token. */
const GRAPH_VERSION = 'v27.0';
const GRAPH_URL = `https://graph.facebook.com/${GRAPH_VERSION}`;
const FACEBOOK: oauth.ServerMetadata = {
  issuer: 'https://www.facebook.com',
  authorization_endpoint: `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`,
  token_endpoint: `${GRAPH_URL}/oauth/access_token`,
};
const FACEBOOK_PERSON = new URL(`${GRAPH_URL}/me?fields=id,email`);

const facebookPersonSchema = z.object({
  id: z.string().min(1),
  // Left out when the person has no valid address there.
  email: z.string().optional(),
});

/** An email as registering would store it, or null for none we can use. */
function usableEmail(email: unknown): string | null {
  return emailSchema.nullable().catch(null).parse(email);
}

/** The requests to Google and Meta: where to send a person, and who came back. */
@Injectable()
export class SocialProvidersService {
  private readonly clients: Readonly<
    Record<SocialProvider, oauth.Configuration | null>
  >;
  private readonly publicUrl: string | undefined;

  constructor(config: ConfigService<BackendEnv, true>) {
    const read = (name: keyof BackendEnv) =>
      config.get<string | undefined>(name);
    const clientOf = (
      server: oauth.ServerMetadata,
      id: string | undefined,
      secret: string | undefined,
    ) =>
      id === undefined || secret === undefined
        ? null
        : new oauth.Configuration(server, id, secret);
    this.publicUrl = read('PUBLIC_URL');
    this.clients = {
      google: clientOf(
        GOOGLE,
        read('GOOGLE_SIGN_IN_CLIENT_ID'),
        read('GOOGLE_SIGN_IN_CLIENT_SECRET'),
      ),
      facebook: clientOf(
        FACEBOOK,
        read('FACEBOOK_APP_ID'),
        read('FACEBOOK_APP_SECRET'),
      ),
    };
  }

  /** Those the backend has keys for. */
  available(): SocialProvider[] {
    return SOCIAL_PROVIDERS.filter((name) => this.clients[name] !== null);
  }

  /** A new attempt, and the provider's page to send the person to. */
  async begin(
    provider: SocialProvider,
  ): Promise<{ readonly attempt: SocialAttempt; readonly page: URL }> {
    const attempt: SocialAttempt = {
      provider,
      state: oauth.randomState(),
      nonce: oauth.randomNonce(),
      codeVerifier: oauth.randomPKCECodeVerifier(),
    };
    const parameters = {
      redirect_uri: this.callbackUrl(provider).href,
      state: attempt.state,
      ...(provider === 'google'
        ? {
            scope: 'openid email',
            nonce: attempt.nonce,
            code_challenge: await oauth.calculatePKCECodeChallenge(
              attempt.codeVerifier,
            ),
            code_challenge_method: 'S256',
            // Somebody with several accounts chooses, each time.
            prompt: 'select_account',
          }
        : { scope: 'public_profile,email' }),
    };
    return {
      attempt,
      page: oauth.buildAuthorizationUrl(this.clientOf(provider), parameters),
    };
  }

  /**
   * Who the provider says came back, from the address it sent them to. Throws
   * when the answer is not one to this attempt, or the provider refuses it.
   */
  identify(attempt: SocialAttempt, address: string): Promise<Arrival> {
    const answer = this.callbackUrl(attempt.provider);
    answer.search = new URL(address, this.publicUrl).search;
    return attempt.provider === 'google'
      ? this.identifyAtGoogle(attempt, answer)
      : this.identifyAtFacebook(attempt, answer);
  }

  private async identifyAtGoogle(
    attempt: SocialAttempt,
    answer: URL,
  ): Promise<Arrival> {
    const tokens = await oauth.authorizationCodeGrant(
      this.clientOf('google'),
      answer,
      {
        expectedState: attempt.state,
        expectedNonce: attempt.nonce,
        pkceCodeVerifier: attempt.codeVerifier,
      },
    );
    const claims = tokens.claims();
    if (claims === undefined) throw new Error('Google sent no ID token.');
    const email =
      claims.email_verified === true ? usableEmail(claims.email) : null;
    return {
      provider: 'google',
      subject: claims.sub,
      email,
      // Google speaks for the addresses it hosts: Gmail's, and those of a
      // Workspace, which has `hd`. It verified any other one long ago.
      ownsEmail:
        email !== null &&
        (email.endsWith('@gmail.com') || typeof claims.hd === 'string'),
    };
  }

  private async identifyAtFacebook(
    attempt: SocialAttempt,
    answer: URL,
  ): Promise<Arrival> {
    const client = this.clientOf('facebook');
    const tokens = await oauth.authorizationCodeGrant(client, answer, {
      expectedState: attempt.state,
    });
    const response = await oauth.fetchProtectedResource(
      client,
      tokens.access_token,
      FACEBOOK_PERSON,
      'GET',
    );
    const { id, email } = facebookPersonSchema.parse(await response.json());
    return {
      provider: 'facebook',
      subject: id,
      email: usableEmail(email),
      // Meta does not say how it knows the address.
      ownsEmail: false,
    };
  }

  /** The address a provider sends people back to, as it is registered there. */
  private callbackUrl(provider: SocialProvider): URL {
    return new URL(socialCallbackRoute(provider), this.publicUrl);
  }

  private clientOf(provider: SocialProvider): oauth.Configuration {
    const client = this.clients[provider];
    if (client === null) throw new Error(`There are no keys for ${provider}.`);
    return client;
  }
}
