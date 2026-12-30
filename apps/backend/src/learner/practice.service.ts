import {
  CONVERSATIONS_BEFORE_PRACTICE,
  type MistakeGroup,
  mistakeGroupSchema,
  type PracticeSuggestion,
  type UserLesson,
} from '@open-lang/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserLessonsService } from './user-lessons.service.js';

/** Mistakes older than this say little about how the User speaks now. */
const RECENT_DAYS = 30;
const MILLISECONDS_PER_DAY = 86_400_000;
/** How many mistakes the User is shown, and how many the writer is told of. */
const EXAMPLES_SHOWN = 2;
const EXAMPLES_FOR_WRITER = 8;

interface Example {
  readonly said: string;
  readonly english: string;
}

/** Finds the kind of mistake a User keeps making, and has it practised. */
@Injectable()
export class PracticeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lessons: UserLessonsService,
  ) {}

  /**
   * The group with mistakes in the most Conversations since it was last
   * practised; the one made last comes first when two are even. Null while
   * none came back often enough.
   */
  async suggestionFor(userId: string): Promise<PracticeSuggestion | null> {
    const mistakes = await this.prisma.mistake.findMany({
      where: {
        userId,
        practisedAt: null,
        at: { gte: new Date(Date.now() - RECENT_DAYS * MILLISECONDS_PER_DAY) },
      },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      select: { group: true, conversationId: true, said: true, english: true },
    });
    let most: PracticeSuggestion | null = null;
    for (const stored of new Set(mistakes.map(({ group }) => group))) {
      const made = mistakes.filter(({ group }) => group === stored);
      // A group a later version took away is not offered.
      const group = mistakeGroupSchema.safeParse(stored);
      const conversations = new Set(made.map((one) => one.conversationId)).size;
      if (
        group.success &&
        conversations >= CONVERSATIONS_BEFORE_PRACTICE &&
        conversations > (most?.conversations ?? 0)
      ) {
        most = {
          group: group.data,
          conversations,
          examples: examplesOf(made, EXAMPLES_SHOWN),
        };
      }
    }
    return most;
  }

  /**
   * The lesson that practises the group. `404` when the User has no such
   * mistake left to practise.
   */
  async lessonFor(userId: string, group: MistakeGroup): Promise<UserLesson> {
    const mistakes = await this.prisma.mistake.findMany({
      where: { userId, group, practisedAt: null },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: EXAMPLES_FOR_WRITER,
      select: { said: true, english: true },
    });
    if (mistakes.length === 0) {
      throw new NotFoundException('There is nothing of this to practise.');
    }
    return this.lessons.practiceOf(userId, {
      group,
      mistakes: examplesOf(mistakes, EXAMPLES_FOR_WRITER),
    });
  }
}

function examplesOf(mistakes: readonly Example[], most: number): Example[] {
  return mistakes
    .slice(0, most)
    .map(({ said, english }) => ({ said, english }));
}
