import { Prisma } from '../generated/prisma/client.js';

/**
 * What kind of error this is, for a log line: a Prisma error's code, or the
 * error's class name. Never its message, which may echo the text of a Note.
 */
export function errorKindOf(error: unknown): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return `Prisma ${error.code}`;
  }
  return error instanceof Error ? error.name : typeof error;
}
