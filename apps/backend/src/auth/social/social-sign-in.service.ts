import type {
  PendingIdentity,
  socialRegisterRequestSchema,
} from '@open-lang/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { z } from 'zod';
import type { User as UserRecord } from '../../generated/prisma/client.js';
import { isUniqueConstraintViolation } from '../../prisma/prisma-errors.js';
import { UsersService } from '../../users/users.service.js';
import { AuthService } from '../auth.service.js';
import type { SignedIn, ValidSignInRequest } from '../auth.types.js';
import type { SocialIdentity } from './social-cookies.js';

export type ValidSocialRegisterRequest = z.output<
  typeof socialRegisterRequestSchema
>;

/**
 * Joins identities to Users. An identity never joins the User with the same
 * email by itself: registering does not verify emails, so that User may be
 * somebody who typed this person's. The password proves who they are.
 */
@Injectable()
export class SocialSignInService {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  userOf({ provider, subject }: SocialIdentity): Promise<UserRecord | null> {
    return this.users.findByIdentity(provider, subject);
  }

  async describe({
    provider,
    email,
  }: SocialIdentity): Promise<PendingIdentity> {
    const waysIn = email === null ? [] : await this.users.waysInOf(email);
    return { provider, email, waysIn };
  }

  /** The invite code comes first, as when registering with a password. */
  async register(
    { provider, subject, email: vouchedEmail }: SocialIdentity,
    request: ValidSocialRegisterRequest,
  ): Promise<SignedIn> {
    this.auth.checkInviteCode(request.inviteCode);
    const email = vouchedEmail ?? request.email;
    if (email === undefined) {
      throw new BadRequestException('Hãy nhập đúng địa chỉ email.');
    }
    const user = await this.auth.createUser({
      email,
      identity: { provider, subject },
    });
    return this.auth.startSession(user);
  }

  async link(
    { provider, subject }: SocialIdentity,
    credentials: ValidSignInRequest,
  ): Promise<SignedIn> {
    const user = await this.auth.authenticate(credentials);
    await this.users
      .addIdentity(user.id, { provider, subject })
      .catch((error: unknown) => {
        throw isUniqueConstraintViolation(error)
          ? new ConflictException(
              'Tài khoản này đã liên kết với một tài khoản khác cùng loại.',
            )
          : error;
      });
    return this.auth.startSession(user);
  }
}
