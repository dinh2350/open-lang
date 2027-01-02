import type {
  ChangeSettingsRequest,
  PendingIdentity,
  Role,
  SocialProvider,
  User,
  UserDetails,
} from '@open-lang/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import argon2 from 'argon2';
import { CatalogService } from '../catalog/catalog.service.js';
import { Prisma, type User as UserRecord } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RefreshTokenService } from '../refresh-tokens/refresh-token.service.js';
import { toUserDetails } from './user.mapper.js';

/**
 * Locks the row of every unlocked Admin until the transaction ends, and
 * returns their ids. Every change that could leave the app without an
 * unlocked Admin takes these locks first, so two Admins demoting or locking
 * each other at the same moment can't both count the other as the remaining
 * Admin: the second one waits, then counts again.
 */
async function lockUnlockedAdmins(
  transaction: Prisma.TransactionClient,
): Promise<string[]> {
  const admins = await transaction.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE role = 'admin' AND NOT locked FOR UPDATE`;
  return admins.map((admin) => admin.id);
}

// lockUnlockedAdmins relies on READ COMMITTED: a query that waited for a
// lock re-reads the rows that changed meanwhile.
const LOCKS_UNLOCKED_ADMINS = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
};

/** An account at Google or Facebook that signs a User in. */
export interface Identity {
  readonly provider: SocialProvider;
  /** The id of the account at the provider. */
  readonly subject: string;
}

export interface NewUser {
  readonly email: string;
  /** Left out for a User who signs in with `identity` only. */
  readonly passwordHash?: string;
  readonly identity?: Identity;
  readonly role?: Role;
}

function isTheOnlyAdmin(userId: string, adminIds: readonly string[]): boolean {
  return adminIds.length === 1 && adminIds[0] === userId;
}

/** The User with this id. `404` when nobody has it. */
async function findUser(
  transaction: Prisma.TransactionClient,
  userId: string,
): Promise<UserRecord> {
  const user = await transaction.user.findUnique({ where: { id: userId } });
  if (user === null) {
    throw new NotFoundException('Không có người dùng này.');
  }
  return user;
}

/** The User records, and what Admins do with Users. */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly catalog: CatalogService,
  ) {}

  /** The User with this id, or null when nobody has it. */
  findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** The User with this email, or null when nobody has it. */
  findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  /** Any one Admin, or null when there is none. */
  findAnAdmin(): Promise<UserRecord | null> {
    return this.prisma.user.findFirst({ where: { role: 'admin' } });
  }

  /** Creates a User; a Member unless `role` says otherwise. */
  create({ identity, ...data }: NewUser): Promise<UserRecord> {
    return this.prisma.user.create({
      data: { ...data, ...(identity && { identities: { create: identity } }) },
    });
  }

  /** The User this account at a provider signs in, or null for none. */
  findByIdentity(
    provider: SocialProvider,
    subject: string,
  ): Promise<UserRecord | null> {
    return this.prisma.user.findFirst({
      where: { identities: { some: { provider, subject } } },
    });
  }

  /** Lets an account at a provider sign this User in, besides what they have. */
  async addIdentity(userId: string, identity: Identity): Promise<void> {
    await this.prisma.userIdentity.create({ data: { userId, ...identity } });
  }

  /**
   * Gives a Member's account to the owner of its email, who signs in with
   * `identity` from now on. Whoever made it may be somebody else, so its
   * password goes and every session ends. Null, and nothing changes, for an
   * Admin, and for a User who already signs in with a provider.
   */
  async handOver(
    userId: string,
    identity: Identity,
  ): Promise<UserRecord | null> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.user.updateMany({
        where: {
          id: userId,
          role: 'member',
          locked: false,
          identities: { none: {} },
        },
        data: { passwordHash: null },
      });
      if (count === 0) return null;
      await this.refreshTokens.revokeAllOf(userId, transaction);
      return transaction.user.update({
        where: { id: userId },
        data: { identities: { create: identity } },
      });
    });
  }

  /** How the User with this email signs in; empty when nobody has it. */
  async waysInOf(email: string): Promise<PendingIdentity['waysIn']> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        passwordHash: true,
        identities: { select: { provider: true } },
      },
    });
    if (user === null) return [];
    return [
      ...(user.passwordHash === null ? [] : (['password'] as const)),
      ...user.identities.map(({ provider }) => provider),
    ];
  }

  /**
   * Keeps what the User chose, and leaves the settings that are not named.
   * `400` for a path that is no main one or has nothing published.
   */
  async changeSettings(
    id: string,
    { character, learningPath, selfLevel }: ChangeSettingsRequest,
  ): Promise<UserRecord> {
    if (
      learningPath !== undefined &&
      !(await this.catalog.isMainPath(learningPath))
    ) {
      throw new BadRequestException('There is no such path to follow.');
    }
    return this.prisma.user.update({
      where: { id },
      data: { character, learningPath, selfLevel },
    });
  }

  /** Mọi người dùng, cũ nhất trước. */
  async listUsers(): Promise<UserDetails[]> {
    const records = await this.prisma.user.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return records.map(toUserDetails);
  }

  /** Changes another User's Role. An Admin may not change their own. */
  async changeRole(
    admin: User,
    userId: string,
    role: Role,
  ): Promise<UserDetails> {
    if (userId === admin.id) {
      throw new ConflictException('Bạn không đổi được vai trò của chính mình.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const adminIds = await lockUnlockedAdmins(transaction);
      await findUser(transaction, userId);
      if (role === 'member' && isTheOnlyAdmin(userId, adminIds)) {
        throw new ConflictException(
          'Phải còn ít nhất một Admin đang hoạt động.',
        );
      }
      return toUserDetails(
        await transaction.user.update({
          where: { id: userId },
          data: { role },
        }),
      );
    }, LOCKS_UNLOCKED_ADMINS);
  }

  /**
   * Locks or unlocks another User. Locking also signs them out everywhere,
   * in the same transaction, so a Locked User never keeps a refresh token.
   * An Admin may not lock themselves.
   */
  async changeLocked(
    admin: User,
    userId: string,
    locked: boolean,
  ): Promise<UserDetails> {
    if (locked && userId === admin.id) {
      throw new ConflictException('Bạn không tự khoá mình được.');
    }
    return this.prisma.$transaction(async (transaction) => {
      const adminIds = await lockUnlockedAdmins(transaction);
      await findUser(transaction, userId);
      if (locked && isTheOnlyAdmin(userId, adminIds)) {
        throw new ConflictException(
          'Phải còn ít nhất một Admin đang hoạt động.',
        );
      }
      // Changing the User's row first makes a concurrent refresh wait for
      // this transaction, so the revocation below sees its new refresh token.
      const user = await transaction.user.update({
        where: { id: userId },
        data: { locked },
      });
      if (locked) {
        await this.refreshTokens.revokeAllOf(userId, transaction);
      }
      return toUserDetails(user);
    }, LOCKS_UNLOCKED_ADMINS);
  }

  /**
   * Sets a new password for a User who forgot theirs, and signs them out
   * everywhere in the same transaction, so no refresh token they hold from
   * before keeps them signed in.
   */
  async setPassword(userId: string, password: string): Promise<void> {
    // Hashing is slow on purpose, so it happens before the transaction.
    const passwordHash = await argon2.hash(password);
    await this.prisma.$transaction(async (transaction) => {
      await findUser(transaction, userId);
      await transaction.user.update({
        where: { id: userId },
        data: { passwordHash },
      });
      await this.refreshTokens.revokeAllOf(userId, transaction);
    });
  }
}
