import type { TalkTime, User } from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BackendEnv } from '../config/env.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';

const SECOND_MS = 1000;
const SECONDS_PER_MINUTE = 60;
const DAY_MS = 86_400_000;
/** Vietnam has no daylight saving time. */
const VIETNAM_OFFSET_MS = 7 * 3_600_000;
/** With less than this left there is no time to say anything. */
const SHORTEST_TALK_SECONDS = 30;
/** With no end marker and no Turn for this long, the Agent is taken as gone. */
const QUIET_MS = 5 * 60_000;

interface TurnTimes {
  readonly startedAt: Date;
  readonly endedAt: Date | null;
}

/** 00:00 in Vietnam on the day of `now`. */
function startOfDay(now: Date): Date {
  const local = now.getTime() + VIETNAM_OFFSET_MS;
  return new Date(local - (local % DAY_MS) - VIETNAM_OFFSET_MS);
}

/**
 * How long a Conversation took, silence included, as LiveKit counts that too:
 * from its first Turn, so one the Agent never spoke in took no time, to its end
 * marker. Without one it goes on, or the Agent crashed after the last Turn.
 */
function millisecondsOf(
  turns: readonly TurnTimes[],
  endedAt: Date | null,
  now: Date,
): number {
  if (turns.length === 0) return 0;
  const start = Math.min(...turns.map((turn) => turn.startedAt.getTime()));
  const lastTurn = Math.max(
    ...turns.map((turn) => (turn.endedAt ?? turn.startedAt).getTime()),
  );
  const unmarkedEnd =
    now.getTime() - lastTurn < QUIET_MS ? now.getTime() : lastTurn;
  return Math.max(0, (endedAt?.getTime() ?? unmarkedEnd) - start);
}

/** How long each Member may talk with the tutor in a day. */
@Injectable()
export class TalkTimeService {
  constructor(
    private readonly config: ConfigService<BackendEnv, true>,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * What the User has left today, in Vietnam: no limit for an Admin, or when
   * `DAILY_TALK_MINUTES` is not set. A Conversation counts for the day it
   * started.
   */
  async leftOf(user: User, now: Date = new Date()): Promise<TalkTime> {
    const minutes = this.config.get('DAILY_TALK_MINUTES', { infer: true });
    if (minutes === undefined || user.role === 'admin') {
      return { leftSeconds: null };
    }
    const conversations = await this.prisma.conversation.findMany({
      where: { userId: user.id, createdAt: { gte: startOfDay(now) } },
      select: {
        endedAt: true,
        turns: { select: { startedAt: true, endedAt: true } },
      },
    });
    const used = conversations.reduce(
      (total, { turns, endedAt }) =>
        total + millisecondsOf(turns, endedAt, now),
      0,
    );
    const left = Math.floor(minutes * SECONDS_PER_MINUTE - used / SECOND_MS);
    return { leftSeconds: left < SHORTEST_TALK_SECONDS ? 0 : left };
  }
}
