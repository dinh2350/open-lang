import type { ConversationStats } from '@open-lang/shared';

interface TimedTurn {
  readonly role: 'agent' | 'user';
  readonly startedAt: Date;
  readonly endedAt: Date | null;
}

/**
 * How much the User said: their turns, and the whole seconds they spoke, which
 * is null when a turn of theirs has no end, since the sum would be too small.
 */
export function lessonStats(turns: readonly TimedTurn[]): ConversationStats {
  const own = turns.filter(({ role }) => role === 'user');
  let milliseconds = 0;
  for (const { startedAt, endedAt } of own) {
    if (endedAt === null) {
      return { userTurns: own.length, spokenSeconds: null };
    }
    milliseconds += endedAt.getTime() - startedAt.getTime();
  }
  return {
    userTurns: own.length,
    spokenSeconds: Math.round(milliseconds / 1000),
  };
}
