import {
  type CatalogLesson,
  isLessonMastered,
  LESSON_SECONDS,
  lessonIdSchema,
  type LessonProgress,
  saidAlone,
  sentencesLeft,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import {
  CatalogService,
  type PlacedLesson,
} from '../catalog/catalog.service.js';
import type {
  LessonMilestone,
  MilestoneKind,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { conversationDurationSeconds } from '../reports/fluency.js';

/** What the stored turns, or the milestones, show of one lesson. */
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
  ) {}

  /**
   * The published lessons the User learned, mastered or said a sentence of
   * alone, in the order of the catalog. It reads the stored turns each time, so
   * a lesson had before this was measured counts too. What the User reached is
   * then kept: it stays when a sentence, the rule or the turns change later.
   */
  async of(userId: string): Promise<LessonProgress[]> {
    const [had, kept] = await Promise.all([
      this.prisma.conversation.findMany({
        where: { userId, mode: 'lesson', lessonId: { not: null } },
        distinct: ['lessonId'],
        select: { lessonId: true },
      }),
      this.prisma.lessonMilestone.findMany({ where: { userId } }),
    ]);
    const ids = new Set([...had, ...kept].map(({ lessonId }) => lessonId));
    const placed = await this.catalog.placed(
      // One written for the User is in no path.
      [...ids].flatMap((id) => {
        const known = lessonIdSchema.safeParse(id);
        return known.success ? [known.data] : [];
      }),
    );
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
    const standings = await this.standingsOf(userId, [lesson]);
    const said = standings.get(lesson.id)?.said ?? [];
    return sentencesLeft(lesson, [...said]).map(({ english }) => english);
  }

  /** What the User's stored Conversations show of these lessons, by their ids. */
  private async standingsOf(
    userId: string,
    lessons: readonly CatalogLesson[],
  ): Promise<Map<string, Standing>> {
    const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
    const conversations = await this.prisma.conversation.findMany({
      where: { userId, mode: 'lesson', lessonId: { in: [...byId.keys()] } },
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
      const lesson = byId.get(lessonId ?? '');
      if (lesson === undefined) continue;
      const { said, reached } = standingIn(standings, lesson.id);
      const sentences = lesson.sentences.map(({ english }) => english);
      for (const sentence of saidAlone(sentences, turns)) said.add(sentence);
      const isLong =
        (conversationDurationSeconds(turns) ?? 0) >= LESSON_SECONDS;
      if (isLong && lesson.kind !== 'test' && !reached.has('learned')) {
        reached.set('learned', createdAt);
      }
      if (isLessonMastered(lesson, [...said]) && !reached.has('mastered')) {
        reached.set('mastered', createdAt);
      }
    }
    return standings;
  }

  /** Adds the milestones `kept` before to `standings`, and keeps the new ones. */
  private async keepMilestones(
    userId: string,
    standings: Map<string, Standing>,
    kept: readonly LessonMilestone[],
  ): Promise<void> {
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
