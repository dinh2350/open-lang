import {
  type AuthResponse,
  type PendingIdentity,
  signInRequestSchema,
  type SocialProvider,
  socialProviderSchema,
  socialRegisterRequestSchema,
  type SocialSignInError,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AUTH_PATH, PENDING_IDENTITY_PATH, SOCIAL_PATH } from '../../routes.js';
import { AuthService } from '../auth.service.js';
import type { ValidSignInRequest } from '../auth.types.js';
import { Public } from '../decorators/public.decorator.js';
import { setRefreshCookie } from '../refresh-cookie.js';
import { respondSignedIn } from '../respond-signed-in.js';
import { SocialCookies, type SocialIdentity } from './social-cookies.js';
import {
  type Arrival,
  SocialProvidersService,
} from './social-providers.service.js';
import {
  SocialSignInService,
  type ValidSocialRegisterRequest,
} from './social-sign-in.service.js';

/** The frontend's pages a person is sent to after the provider's. */
const START_PAGE = '/';
const FINISH_PAGE = '/finish-sign-in';
const errorPage = (error: SocialSignInError) => `/sign-in?error=${error}`;

/**
 * Signing in with Google or Facebook. The browser itself opens the first two
 * routes, so they answer with redirects. Someone we need more from, such as
 * their password, then finishes with the other ones.
 */
@Public()
@Controller(AUTH_PATH)
export class SocialSignInController {
  private readonly logger = new Logger(SocialSignInController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly cookies: SocialCookies,
    private readonly providers: SocialProvidersService,
    private readonly social: SocialSignInService,
  ) {}

  @Get('providers')
  list(): { providers: SocialProvider[] } {
    return { providers: this.providers.available() };
  }

  @Get(`${SOCIAL_PATH}/:provider`)
  async leave(
    @Param('provider') name: string,
    @Res() response: Response,
  ): Promise<void> {
    const { attempt, page } = await this.providers.begin(this.providerOf(name));
    await this.cookies.setAttempt(response, attempt);
    response.redirect(page.href);
  }

  @Get(`${SOCIAL_PATH}/:provider/callback`)
  async comeBack(
    @Param('provider') name: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const provider = this.providerOf(name);
    const attempt = await this.cookies.takeAttempt(request, response);
    if (request.query.error === 'access_denied') {
      response.redirect(errorPage('cancelled'));
      return;
    }
    if (attempt?.provider !== provider) {
      response.redirect(errorPage('failed'));
      return;
    }
    const identity = await this.providers
      .identify(attempt, request.originalUrl)
      .catch((error: unknown) => {
        // The message only: the cause may hold the provider's answer.
        const reason = error instanceof Error ? error.message : 'unknown';
        this.logger.warn(`Signing in with ${provider} failed: ${reason}`);
        return null;
      });
    response.redirect(
      identity === null
        ? errorPage('failed')
        : await this.pageFor(identity, response),
    );
  }

  /** Signs in the User who came back, or keeps the identity to be finished. */
  private async pageFor(
    { ownsEmail, ...identity }: Arrival,
    response: Response,
  ): Promise<string> {
    const user = await this.social.userOf({ ...identity, ownsEmail });
    if (user === null) {
      await this.cookies.setIdentity(response, identity);
      return FINISH_PAGE;
    }
    if (user.locked) return errorPage('locked');
    const { refreshToken } = await this.auth.startSession(user);
    setRefreshCookie(response, refreshToken);
    return START_PAGE;
  }

  @Get(PENDING_IDENTITY_PATH)
  async pending(@Req() request: Request): Promise<PendingIdentity> {
    return this.social.describe(await this.identityOf(request));
  }

  /** Makes an account, which signs in with this identity. */
  @UseGuards(ThrottlerGuard)
  @Post(`${PENDING_IDENTITY_PATH}/register`)
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Req() request: Request,
    @Body({ schema: socialRegisterRequestSchema })
    body: ValidSocialRegisterRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    const identity = await this.identityOf(request);
    const signedIn = await this.social.register(identity, body);
    this.cookies.clearIdentity(response);
    return respondSignedIn(response, signedIn);
  }

  /** Lets this identity sign in to the account with this email and password. */
  @UseGuards(ThrottlerGuard)
  @Post(`${PENDING_IDENTITY_PATH}/link`)
  @HttpCode(HttpStatus.OK)
  async link(
    @Req() request: Request,
    @Body({ schema: signInRequestSchema }) credentials: ValidSignInRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    const identity = await this.identityOf(request);
    const signedIn = await this.social.link(identity, credentials);
    this.cookies.clearIdentity(response);
    return respondSignedIn(response, signedIn);
  }

  /** `404` for a name that is no provider, or one without keys. */
  private providerOf(name: string): SocialProvider {
    const provider = socialProviderSchema.safeParse(name);
    if (
      !provider.success ||
      !this.providers.available().includes(provider.data)
    ) {
      throw new NotFoundException();
    }
    return provider.data;
  }

  private async identityOf(request: Request): Promise<SocialIdentity> {
    const identity = await this.cookies.identityOf(request);
    if (identity === null) {
      throw new NotFoundException('Đã quá 10 phút. Hãy đăng nhập lại từ đầu.');
    }
    return identity;
  }
}
