import {
  isLessonMastered,
  isTopicTest,
  type Lesson,
  LESSON_SECONDS,
  lessonById,
  type LessonProgress,
  LESSONS,
  saidAlone,
  sentencesLeft,
  TOPIC_TESTS,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import type { MilestoneKind } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { conversationDurationSeconds } from '../reports/fluency.js';

/** The lessons whose sentences are known: a deleted or written one is not. */
const CATALOG = [...LESSONS, ...TOPIC_TESTS];
const CATALOG_IDS = CATALOG.map(({ id }) => id);

/** What the stored turns, or the milestones, show of one lesson. */
interface Standing {
  readonly said: Set<string>;
  readonly reached: Map<MilestoneKind, Date>;
}

/** Finds how far each User is with the lessons they had. */
@Injectable()
export class LessonProgressService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The lessons of the catalog the User learned, mastered or said a sentence of
   * alone, in the order of the catalog. It reads the stored turns each time, so
   * a lesson had before this was measured counts too. What the User reached is
   * then kept: it stays when a sentence, the rule or the turns change later.
   */
  async of(userId: string): Promise<LessonProgress[]> {
    const standings = await this.standingsOf(userId);
    await this.keepMilestones(userId, standings);
    return CATALOG.flatMap((lesson) => {
      const standing = standings.get(lesson.id);
      return standing === undefined ? [] : progressOf(lesson, standing);
    });
  }

  /** The English of the sentences of the lesson the User has yet to say alone. */
  async leftOf(userId: string, lessonId: string): Promise<string[]> {
    const lesson = lessonById(lessonId);
    if (lesson === undefined) return [];
    const said = (await this.standingsOf(userId)).get(lessonId)?.said ?? [];
    return sentencesLeft(lesson, [...said]).map(({ english }) => english);
  }

  /** What the User's stored Conversations show, by the id of the lesson. */
  private async standingsOf(userId: string): Promise<Map<string, Standing>> {
    const conversations = await this.prisma.conversation.findMany({
      where: { userId, mode: 'lesson', lessonId: { in: CATALOG_IDS } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        lessonId: true,
        createdAt: true,
        turns: {
          orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
          select: { role: true, text: true, startedAt: true, endedAt: true },
        },
      },
    });
    const standings = new Map<string, Standing>();
    for (const { lessonId, createdAt, turns } of conversations) {
      const lesson = lessonById(lessonId ?? undefined);
      if (lesson === undefined) continue;
      const { said, reached } = standingIn(standings, lesson.id);
      const sentences = lesson.sentences.map(({ english }) => english);
      for (const sentence of saidAlone(sentences, turns)) said.add(sentence);
      const isLong =
        (conversationDurationSeconds(turns) ?? 0) >= LESSON_SECONDS;
      if (isLong && !isTopicTest(lesson) && !reached.has('learned')) {
        reached.set('learned', createdAt);
      }
      if (isLessonMastered(lesson, [...said]) && !reached.has('mastered')) {
        reached.set('mastered', createdAt);
      }
    }
    return standings;
  }

  /** Adds the milestones kept before to `standings`, and keeps the new ones. */
  private async keepMilestones(
    userId: string,
    standings: Map<string, Standing>,
  ): Promise<void> {
    const kept = await this.prisma.lessonMilestone.findMany({
      where: { userId },
    });
    const isKept = new Set(kept.map(milestoneKey));
    const found = [...standings].flatMap(([lessonId, { reached }]) =>
      [...reached].map(([kind, reachedAt]) => ({
        userId,
        lessonId,
        kind,
        reachedAt,
      })),
    );
    const added = found.filter(
      (milestone) => !isKept.has(milestoneKey(milestone)),
    );
    if (added.length > 0) {
      // Two requests at once may find the same one.
      await this.prisma.lessonMilestone.createMany({
        data: added,
        skipDuplicates: true,
      });
    }
    for (const { lessonId, kind, reachedAt } of kept) {
      standingIn(standings, lessonId).reached.set(kind, reachedAt);
    }
  }
}

const milestoneKey = (milestone: {
  readonly lessonId: string;
  readonly kind: MilestoneKind;
}): string => `${milestone.kind} ${milestone.lessonId}`;

/** The standing of the lesson in `standings`, an empty one when it is new. */
function standingIn(
  standings: Map<string, Standing>,
  lessonId: string,
): Standing {
  const known = standings.get(lessonId);
  if (known !== undefined) return known;
  const standing: Standing = { said: new Set(), reached: new Map() };
  standings.set(lessonId, standing);
  return standing;
}

/** What to tell of a lesson; nothing when nothing of it was reached or said. */
function progressOf(
  { id, sentences }: Lesson,
  { said, reached }: Standing,
): LessonProgress[] {
  if (said.size === 0 && reached.size === 0) return [];
  const learnedAt = reached.get('learned')?.toISOString();
  const masteredAt = reached.get('mastered')?.toISOString();
  return [
    {
      lessonId: id,
      said: sentences
        .map(({ english }) => english)
        .filter((english) => said.has(english)),
      ...(learnedAt !== undefined && { learnedAt }),
      ...(masteredAt !== undefined && { masteredAt }),
    },
  ];
}
