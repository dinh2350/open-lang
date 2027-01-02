import {
  TOPIC_TEST_PREFIX,
  type CatalogLesson,
  isLessonMastered,
  LESSON_SECONDS,
  type LessonProgress,
  sentencesLeft,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import {
  CatalogService,
  type PlacedLesson,
} from '../catalog/catalog.service.js';
import {
  LESSON_COLUMNS,
  lessonColumnsOf,
  lessonIdOf,
} from '../conversations/lesson-columns.js';
import type { MilestoneKind } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConversationMeasures } from './conversation-measures.service.js';

/** What a User reached in a lesson, or in the test of a topic. */
interface Milestone {
  readonly lessonId: string;
  readonly kind: MilestoneKind;
  readonly reachedAt: Date;
}

/** What the Conversations, or the milestones, show of one lesson. */
interface Standing {
  readonly said: Set<string>;
  readonly reached: Map<MilestoneKind, Date>;
}

/** Finds how far each User is with the lessons they had. */
@Injectable()
export class LessonProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly measures: ConversationMeasures,
  ) {}

  /**
   * The published lessons the User learned, mastered or said a sentence of
   * alone, in the order of the catalog. What the User reached is then kept: it
   * stays when a sentence or the rule changes later.
   */
  async of(userId: string): Promise<LessonProgress[]> {
    await this.measures.measurePending(userId);
    const [had, kept] = await Promise.all([
      this.prisma.conversation.findMany({
        where: { userId, mode: 'lesson' },
        distinct: ['catalogLessonId', 'testTopicId'],
        // One written for the User is in no path.
        select: { catalogLessonId: true, testTopicId: true },
      }),
      this.keptOf(userId),
    ]);
    const ids = new Set([
      ...had.map((one) => lessonIdOf({ ...one, userLessonId: null }) ?? ''),
      ...kept.map(({ lessonId }) => lessonId),
    ]);
    ids.delete('');
    const placed = await this.catalog.placed([...ids]);
    const standings = await this.standingsOf(
      userId,
      placed.map(({ lesson }) => lesson),
    );
    await this.keepMilestones(userId, standings, kept);
    return placed.flatMap((one) => {
      const standing = standings.get(one.lesson.id);
      return standing === undefined ? [] : progressOf(one, standing);
    });
  }

  /** The English of the sentences of the lesson the User has yet to say alone. */
  async leftOf(userId: string, lesson: CatalogLesson): Promise<string[]> {
    await this.measures.measurePending(userId);
    const standings = await this.standingsOf(userId, [lesson]);
    const said = standings.get(lesson.id)?.said ?? [];
    return sentencesLeft(lesson, [...said]).map(({ english }) => english);
  }

  /** What the User's measured Conversations show of these lessons, by their ids. */
  private async standingsOf(
    userId: string,
    lessons: readonly CatalogLesson[],
  ): Promise<Map<string, Standing>> {
    const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
    const columns = [...byId.keys()].map(lessonColumnsOf);
    const conversations = await this.prisma.conversation.findMany({
      where: {
        userId,
        mode: 'lesson',
        OR: [
          {
            catalogLessonId: {
              in: columns.flatMap((one) => one.catalogLessonId ?? []),
            },
          },
          {
            testTopicId: {
              in: columns.flatMap((one) => one.testTopicId ?? []),
            },
          },
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        ...LESSON_COLUMNS,
        createdAt: true,
        durationSeconds: true,
        said: { select: { sentence: { select: { english: true } } } },
      },
    });
    const standings = new Map<string, Standing>();
    for (const conversation of conversations) {
      const lesson = byId.get(lessonIdOf(conversation) ?? '');
      if (lesson === undefined) continue;
      const { createdAt, durationSeconds } = conversation;
      const { said, reached } = standingIn(standings, lesson.id);
      for (const { sentence } of conversation.said) said.add(sentence.english);
      const isLong = (durationSeconds ?? 0) >= LESSON_SECONDS;
      if (isLong && lesson.kind !== 'test' && !reached.has('learned')) {
        reached.set('learned', createdAt);
      }
      if (isLessonMastered(lesson, [...said]) && !reached.has('mastered')) {
        reached.set('mastered', createdAt);
      }
    }
    return standings;
  }

  /** What the User reached, as it was kept. */
  private async keptOf(userId: string): Promise<Milestone[]> {
    const [achievements, passes] = await Promise.all([
      this.prisma.lessonAchievement.findMany({ where: { userId } }),
      this.prisma.topicTestPass.findMany({ where: { userId } }),
    ]);
    return [
      ...achievements,
      ...passes.map(({ topicId, passedAt }) => ({
        lessonId: `${TOPIC_TEST_PREFIX}${topicId}`,
        kind: 'mastered' as const,
        reachedAt: passedAt,
      })),
    ];
  }

  /** Adds the milestones `kept` before to `standings`, and keeps the new ones. */
  private async keepMilestones(
    userId: string,
    standings: Map<string, Standing>,
    kept: readonly Milestone[],
  ): Promise<void> {
    const isKept = new Set(kept.map(milestoneKey));
    const found = [...standings].flatMap(([lessonId, { reached }]) =>
      [...reached].map(([kind, reachedAt]) => ({
        lessonId,
        kind,
        reachedAt,
      })),
    );
    const added = found.filter(
      (milestone) => !isKept.has(milestoneKey(milestone)),
    );
    // Two requests at once may find the same one.
    await this.prisma.lessonAchievement.createMany({
      data: added.flatMap(({ lessonId, ...reached }) => {
        const { catalogLessonId } = lessonColumnsOf(lessonId);
        return catalogLessonId
          ? [{ userId, lessonId: catalogLessonId, ...reached }]
          : [];
      }),
      skipDuplicates: true,
    });
    await this.prisma.topicTestPass.createMany({
      data: added.flatMap(({ lessonId, reachedAt }) => {
        const { testTopicId } = lessonColumnsOf(lessonId);
        return testTopicId
          ? [{ userId, topicId: testTopicId, passedAt: reachedAt }]
          : [];
      }),
      skipDuplicates: true,
    });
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
  { lesson: { id, sentences, ...lesson }, pathSlug }: PlacedLesson,
  { said, reached }: Standing,
): LessonProgress[] {
  if (said.size === 0 && reached.size === 0) return [];
  const learnedAt = reached.get('learned')?.toISOString();
  const masteredAt = reached.get('mastered')?.toISOString();
  return [
    {
      lessonId: id,
      kind: lesson.kind,
      title: lesson.title,
      pathSlug,
      topicId: lesson.topicId,
      sentenceCount: sentences.length,
      said: sentences
        .map(({ english }) => english)
        .filter((english) => said.has(english)),
      ...(learnedAt !== undefined && { learnedAt }),
      ...(masteredAt !== undefined && { masteredAt }),
    },
  ];
}
