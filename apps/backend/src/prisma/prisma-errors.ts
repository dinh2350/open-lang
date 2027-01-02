import { Prisma } from '../generated/prisma/client.js';

/** Whether a write failed for a value that must be unique and is taken. */
export function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
