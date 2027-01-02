import { saidAlone } from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import { isOverAt } from '../conversations/is-over.js';
import { lessonStats } from '../conversations/lesson-stats.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { conversationDurationSeconds } from '../reports/fluency.js';

const PENDING = {
  id: true,
  mode: true,
  catalogLessonId: true,
  testTopicId: true,
  turns: {
    orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
    select: { role: true, text: true, startedAt: true, endedAt: true },
  },
} satisfies Prisma.ConversationSelect;

type Pending = Prisma.ConversationGetPayload<{ select: typeof PENDING }>;

/**
 * Works out what the lists and the progress need of a Conversation from its
 * Turns, once, and stores it: comparing all a User ever said with all the
 * sentences takes a second after a year of lessons.
 */
@Injectable()
export class ConversationMeasures {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Measures the User's Conversations that were not. One that goes on is
   * measured as far as it got, and again the next time.
   */
  async measurePending(userId: string, now: Date = new Date()): Promise<void> {
    const ofUser = { userId, measuredAt: null };
    const [over, going] = await Promise.all([
      this.prisma.conversation.findMany({
        where: { ...ofUser, ...isOverAt(now) },
        select: PENDING,
      }),
      this.prisma.conversation.findMany({
        where: { ...ofUser, NOT: isOverAt(now), turns: { some: {} } },
        select: PENDING,
      }),
    ]);
    for (const conversation of over) await this.measure(conversation, now);
    for (const conversation of going) await this.measure(conversation, null);
  }

  private async measure(
    conversation: Pending,
    measuredAt: Date | null,
  ): Promise<void> {
    const { id, turns } = conversation;
    const seconds = conversationDurationSeconds(turns);
    const sentenceIds = await this.saidIn(conversation);
    await this.prisma.$transaction([
      this.prisma.saidSentence.deleteMany({ where: { conversationId: id } }),
      this.prisma.saidSentence.createMany({
        data: sentenceIds.map((sentenceId) => ({
          conversationId: id,
          sentenceId,
        })),
        // Two requests at once may measure the same one.
        skipDuplicates: true,
      }),
      this.prisma.conversation.updateMany({
        where: { id },
        data: {
          durationSeconds: seconds === null ? null : Math.floor(seconds),
          ...lessonStats(turns),
          measuredAt,
        },
      }),
    ]);
  }

  /** The ids of the sentences of its lesson the User said alone. */
  private async saidIn({
    mode,
    catalogLessonId,
    testTopicId,
    turns,
  }: Pending): Promise<string[]> {
    const isNone = catalogLessonId === null && testTopicId === null;
    if (mode !== 'lesson' || isNone) return [];
    const taught = await this.prisma.sentence.findMany({
      where: {
        lessons: {
          some:
            testTopicId === null
              ? { lessonId: catalogLessonId ?? undefined }
              : { lesson: { topicId: testTopicId, kind: 'lesson' } },
        },
      },
      select: { id: true, english: true },
    });
    const said = new Set(
      saidAlone(
        taught.map(({ english }) => english),
        turns,
      ),
    );
    return taught
      .filter(({ english }) => said.has(english))
      .map(({ id }) => id);
  }
}
