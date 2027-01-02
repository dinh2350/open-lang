import {
  type CatalogLesson,
  type OutlineLesson,
  type OutlineTopic,
  type PathOutline,
  pathOutlineSchema,
  type PathSummary,
  pathSummarySchema,
  type StageSentences,
  TOPIC_TEST_PREFIX,
  topicTestOf,
} from '@open-lang/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IN_ORDER, toCatalogLesson, WITH_SENTENCES } from './catalog-rows.js';

const PUBLISHED = { status: 'published' } as const;
const HAS_PUBLISHED = { lessons: { some: PUBLISHED } } as const;

/** A lesson with the path it is in. */
export interface PlacedLesson {
  readonly lesson: CatalogLesson;
  readonly pathSlug: string;
}

/** The paths and lessons Members learn: only what is published. */
@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /** The paths that have a published lesson. */
  async paths(): Promise<PathSummary[]> {
    const rows = await this.prisma.learningPath.findMany({
      orderBy: IN_ORDER,
      include: {
        stages: {
          select: {
            topics: {
              where: HAS_PUBLISHED,
              select: { _count: { select: { lessons: { where: PUBLISHED } } } },
            },
          },
        },
      },
    });
    return rows.flatMap(({ stages, ...path }) => {
      const topics = stages.flatMap((stage) => stage.topics);
      if (topics.length === 0) return [];
      const lessonCount = topics.reduce(
        (sum, { _count }) => sum + _count.lessons,
        0,
      );
      return [
        pathSummarySchema.parse({
          ...path,
          topicCount: topics.length,
          lessonCount,
        }),
      ];
    });
  }

  /** Whether a User may follow the path: a main one with something to learn. */
  async isMainPath(slug: string): Promise<boolean> {
    const count = await this.prisma.learningPath.count({
      where: {
        slug,
        kind: 'main',
        stages: { some: { topics: { some: HAS_PUBLISHED } } },
      },
    });
    return count > 0;
  }

  /** The path with its stages, topics and lessons. `404` when none is published. */
  async outline(slug: string): Promise<PathOutline> {
    const path = await this.prisma.learningPath.findUnique({
      where: { slug },
      include: {
        stages: {
          where: { topics: { some: HAS_PUBLISHED } },
          orderBy: IN_ORDER,
          include: {
            topics: {
              where: HAS_PUBLISHED,
              orderBy: IN_ORDER,
              include: {
                lessons: {
                  where: PUBLISHED,
                  orderBy: IN_ORDER,
                  include: WITH_SENTENCES,
                },
              },
            },
          },
        },
      },
    });
    if (path === null || path.stages.length === 0) {
      throw new NotFoundException('There is no such path.');
    }
    const stages = path.stages.map(({ topics, ...stage }) => ({
      ...stage,
      topics: topics.map(({ id, title, lessons }): OutlineTopic => {
        const whole = lessons.map((row) => toCatalogLesson(row, stage.support));
        const test = topicTestOf({ id, title }, whole);
        return {
          id,
          title,
          lessons: whole.map(toOutline),
          ...(test !== undefined && { test: toOutline(test) }),
        };
      }),
    }));
    const topics = stages.flatMap((stage) => stage.topics);
    return pathOutlineSchema.parse({
      ...path,
      stages,
      topicCount: topics.length,
      lessonCount: topics.flatMap(({ lessons }) => lessons).length,
    });
  }

  /** The sentences the published lessons of the stage teach. `404` when none. */
  async stageSentences(stageId: string): Promise<StageSentences> {
    const rows = await this.prisma.catalogLesson.findMany({
      where: { ...PUBLISHED, kind: 'lesson', topic: { stageId } },
      orderBy: [{ topic: { position: 'asc' } }, ...IN_ORDER],
      include: WITH_SENTENCES,
    });
    if (rows.length === 0) {
      throw new NotFoundException('There is no such stage.');
    }
    return {
      sentences: rows.flatMap((row) => toCatalogLesson(row, 1).sentences),
    };
  }

  /**
   * The lesson, or the test of a topic, with this id. An Admin may also have a
   * draft, to try it. `404` for anything else.
   */
  async lessonFor(
    user: { readonly role: string },
    id: string,
  ): Promise<{ readonly lesson: CatalogLesson; readonly isDraft: boolean }> {
    const published = (await this.placed([id])).at(0);
    if (published !== undefined) {
      return { lesson: published.lesson, isDraft: false };
    }
    const draft =
      user.role === 'admin' ? (await this.placed([id], {})).at(0) : undefined;
    if (draft === undefined) {
      throw new NotFoundException('There is no such lesson.');
    }
    return { lesson: draft.lesson, isDraft: true };
  }

  /**
   * The published lessons and topic tests with these ids, in the order of the
   * catalog. An id nothing published has is left out.
   */
  async placed(
    ids: readonly string[],
    status: Prisma.CatalogLessonWhereInput = PUBLISHED,
  ): Promise<PlacedLesson[]> {
    const wanted = new Set(ids);
    const topicIds = ids
      .filter((id) => id.startsWith(TOPIC_TEST_PREFIX))
      .map((id) => id.slice(TOPIC_TEST_PREFIX.length));
    const lessonIds = ids.filter((id) => !id.startsWith(TOPIC_TEST_PREFIX));
    const topics = await this.prisma.pathTopic.findMany({
      where: {
        OR: [
          { id: { in: topicIds } },
          { lessons: { some: { id: { in: lessonIds } } } },
        ],
      },
      orderBy: [
        { stage: { path: { position: 'asc' } } },
        { stage: { position: 'asc' } },
        ...IN_ORDER,
      ],
      include: {
        lessons: {
          where: status,
          orderBy: IN_ORDER,
          include: WITH_SENTENCES,
        },
        stage: { select: { support: true, path: { select: { slug: true } } } },
      },
    });
    return topics.flatMap(({ stage, lessons: rows, ...topic }) => {
      const lessons = rows.map((row) => toCatalogLesson(row, stage.support));
      const test = topicTestOf(topic, lessons);
      return [...lessons, ...(test === undefined ? [] : [test])]
        .filter(({ id }) => wanted.has(id))
        .map((lesson) => ({ lesson, pathSlug: stage.path.slug }));
    });
  }
}

function toOutline({
  id,
  kind,
  title,
  goal,
  isReviewed,
  sentences,
}: CatalogLesson): OutlineLesson {
  return {
    id,
    kind,
    title,
    goal,
    isReviewed,
    sentenceCount: sentences.length,
  };
}
