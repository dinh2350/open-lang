import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

/** The message and the code of a refused write, for what an Admin does wrong. */
export function refusal(error: unknown): unknown {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;
  switch (error.code) {
    case 'P2002':
      return new ConflictException('The catalog has one of that name already.');
    case 'P2003':
      return new NotFoundException('What it belongs to is not there.');
    case 'P2025':
      return new NotFoundException('It is not in the catalog.');
    default:
      return error;
  }
}

export async function orRefuse<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    throw refusal(error);
  }
}
