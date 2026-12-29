import {
  characterIdSchema,
  DEFAULT_CHARACTER,
  learningPathIdSchema,
  selfLevelSchema,
  type User,
  type UserDetails,
} from '@open-lang/shared';
import type { User as UserRecord } from '../generated/prisma/client.js';

/**
 * A User as the API returns it: never the password hash. One whose character
 * the app no longer has gets the default one; one whose path it no longer has
 * has none, so they are asked again.
 */
export function toUser(record: UserRecord): User {
  return {
    id: record.id,
    email: record.email,
    role: record.role,
    character: characterIdSchema
      .catch(DEFAULT_CHARACTER)
      .parse(record.character),
    learningPath: learningPathIdSchema
      .nullable()
      .catch(null)
      .parse(record.learningPath),
    selfLevel: selfLevelSchema.nullable().catch(null).parse(record.selfLevel),
  };
}

/** A User as an Admin sees them: never the password hash. */
export function toUserDetails(record: UserRecord): UserDetails {
  return {
    ...toUser(record),
    locked: record.locked,
    createdAt: record.createdAt.toISOString(),
  };
}
