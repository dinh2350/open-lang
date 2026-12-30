import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { User } from '@open-lang/shared';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import type { BackendEnv } from '../config/env.schema.js';
import { Prisma } from '../generated/prisma/client.js';
import { RefreshTokenService } from '../refresh-tokens/refresh-token.service.js';
import { toUser } from '../users/user.mapper.js';
import { UsersService } from '../users/users.service.js';
import { AuthTokenService } from './auth-token.service.js';
import type {
  SignedIn,
  ValidRegisterRequest,
  ValidSignInRequest,
} from './auth.types.js';
import { AccountLockedException } from './exceptions/account-locked.exception.js';

/** The same for a wrong email and a wrong password, so it reveals neither. */
const WRONG_CREDENTIALS = 'Sai email hoặc mật khẩu.';

function sha256(text: string): Buffer {
  return createHash('sha256').update(text).digest();
}

/** The only unique column a new User can clash on is the email. */
function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

@Injectable()
export class AuthService {
  /**
   * Checked when nobody has the email, so that a sign-in takes as long
   * whether or not the email belongs to a User.
   */
  private unknownUserPasswordHash: Promise<string> | undefined;

  constructor(
    private readonly users: UsersService,
    private readonly authTokens: AuthTokenService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly config: ConfigService<BackendEnv, true>,
  ) {}

  /**
   * Creates a Member and signs them in. The invite code is checked first, so
   * that a person without it learns nothing about who has an account.
   */
  async register(request: ValidRegisterRequest): Promise<SignedIn> {
    this.checkInviteCode(request.inviteCode);
    const passwordHash = await argon2.hash(request.password);
    const record = await this.users
      .create({ email: request.email, passwordHash })
      .catch((error: unknown) => {
        throw isUniqueConstraintViolation(error)
          ? new ConflictException('Email này đã có tài khoản.')
          : error;
      });
    return this.signedIn(
      toUser(record),
      await this.refreshTokens.issue(record.id),
    );
  }

  /** `403` unless the code is the INVITE_CODE, or none is set. */
  private checkInviteCode(inviteCode = ''): void {
    const expected = this.config.get('INVITE_CODE', { infer: true });
    if (expected === undefined) return;
    // Digests have the same length, which timingSafeEqual needs.
    if (!timingSafeEqual(sha256(inviteCode), sha256(expected))) {
      throw new ForbiddenException('Mã mời không đúng.');
    }
  }

  async signIn(request: ValidSignInRequest): Promise<SignedIn> {
    const record = await this.users.findByEmail(request.email);
    this.unknownUserPasswordHash ??= argon2.hash(randomBytes(32));
    const passwordHash =
      record?.passwordHash ?? (await this.unknownUserPasswordHash);
    const passwordMatches = await argon2.verify(passwordHash, request.password);
    if (record === null || !passwordMatches) {
      throw new UnauthorizedException(WRONG_CREDENTIALS);
    }
    // Only after the password matched, so that it reveals nothing to anyone
    // who doesn't know it.
    if (record.locked) {
      throw new AccountLockedException();
    }
    return this.signedIn(
      toUser(record),
      await this.refreshTokens.issue(record.id),
    );
  }

  /**
   * Signs the User of a refresh token in again, without their password: a
   * new Auth Token, and the refresh token rotated.
   */
  async refresh(refreshToken: string | undefined): Promise<SignedIn> {
    const rotated = await this.refreshTokens.rotate(refreshToken);
    return this.signedIn(toUser(rotated.user), rotated.refreshToken);
  }

  private async signedIn(user: User, refreshToken: string): Promise<SignedIn> {
    return {
      authToken: await this.authTokens.issueAuthToken(user),
      user,
      refreshToken,
    };
  }
}
