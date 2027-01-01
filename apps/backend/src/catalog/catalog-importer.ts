import { randomUUID } from 'node:crypto';
import {
  type ImportFile,
  importFileSchema,
  importProblems,
  type ImportResult,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toLessonFields } from './catalog-rows.js';

/** A hosted database takes its time over the hundreds of lessons of a file. */
const TRANSACTION = { maxWait: 10_000, timeout: 60_000 };

/** What of a file the catalog does not have yet, as it is stored. */
interface Additions {
  readonly stages: Prisma.PathStageCreateManyInput[];
  readonly topics: Prisma.PathTopicCreateManyInput[];
  readonly lessons: Prisma.CatalogLessonCreateManyInput[];
  skippedLessons: number;
}

/** Brings files of lessons into the catalog. */
@Injectable()
export class CatalogImporter {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Adds what the catalog does not have yet, by the keys of the file, all or
   * nothing. What is there stays as it is, so a file may come again after an
   * Admin changed its lessons. Each lesson comes in as a draft no teacher has
   * read, whatever the file says. A dry run only counts.
   */
  async import(file: unknown, isDryRun: boolean): Promise<ImportResult> {
    const parsed = importFileSchema.safeParse(file);
    if (!parsed.success) {
      return {
        problems: importProblems(file, parsed.error),
        added: { stages: 0, topics: 0, lessons: 0 },
        skippedLessons: 0,
      };
    }
    if (isDryRun) {
      const stored = await storedPath(this.prisma, parsed.data.path.slug);
      return resultOf(additionsOf(parsed.data, stored, randomUUID()));
    }
    return this.prisma.$transaction(
      (transaction) => write(transaction, parsed.data),
      TRANSACTION,
    );
  }
}

/** The path with the keys of all it holds. */
function storedPath(
  prisma: Pick<Prisma.TransactionClient, 'learningPath'>,
  slug: string,
) {
  return prisma.learningPath.findUnique({
    where: { slug },
    select: {
      stages: {
        select: {
          id: true,
          importKey: true,
          position: true,
          topics: {
            select: {
              id: true,
              importKey: true,
              position: true,
              lessons: { select: { importKey: true, position: true } },
            },
          },
        },
      },
    },
  });
}

type StoredPath = Awaited<ReturnType<typeof storedPath>>;

async function write(
  transaction: Prisma.TransactionClient,
  file: ImportFile,
): Promise<ImportResult> {
  // One import at a time, or two of the same file would both add all of it.
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog-import'))`;
  const last = await transaction.learningPath.aggregate({
    _max: { position: true },
  });
  const { id: pathId } = await transaction.learningPath.upsert({
    where: { slug: file.path.slug },
    create: { ...file.path, position: (last._max.position ?? -1) + 1 },
    update: {},
    select: { id: true },
  });
  const stored = await storedPath(transaction, file.path.slug);
  const additions = additionsOf(file, stored, pathId);
  await transaction.pathStage.createMany({ data: additions.stages });
  await transaction.pathTopic.createMany({ data: additions.topics });
  await transaction.catalogLesson.createMany({ data: additions.lessons });
  return resultOf(additions);
}

const resultOf = ({
  stages,
  topics,
  lessons,
  skippedLessons,
}: Additions): ImportResult => ({
  problems: [],
  added: {
    stages: stages.length,
    topics: topics.length,
    lessons: lessons.length,
  },
  skippedLessons,
});

/** The position after the last of these, then the one after that, and so on. */
function positionsAfter(parts: readonly { readonly position: number }[]) {
  let position = Math.max(-1, ...parts.map((part) => part.position));
  return () => (position += 1);
}

/**
 * What of the file is new. A topic the path already has, in whatever stage,
 * gets its new lessons where it is.
 */
function additionsOf(
  file: ImportFile,
  path: StoredPath,
  pathId: string,
): Additions {
  const additions: Additions = {
    stages: [],
    topics: [],
    lessons: [],
    skippedLessons: 0,
  };
  const storedStages = path?.stages ?? [];
  const stageOf = new Map(storedStages.map((one) => [one.importKey, one]));
  const storedTopics = storedStages.flatMap(({ topics }) => topics);
  const topicOf = new Map(storedTopics.map((one) => [one.importKey, one]));
  const nextStage = positionsAfter(storedStages);
  for (const { key: stageKey, topics, ...stage } of file.stages) {
    const storedStage = stageOf.get(stageKey);
    const stageId = storedStage?.id ?? randomUUID();
    const nextTopic = positionsAfter(storedStage?.topics ?? []);
    if (storedStage === undefined) {
      additions.stages.push({
        ...stage,
        id: stageId,
        pathId,
        importKey: stageKey,
        position: nextStage(),
      });
    }
    for (const { key: topicKey, lessons, ...topic } of topics) {
      const storedTopic = topicOf.get(topicKey);
      const topicId = storedTopic?.id ?? randomUUID();
      const keys = new Set(storedTopic?.lessons.map((one) => one.importKey));
      const nextLesson = positionsAfter(storedTopic?.lessons ?? []);
      if (storedTopic === undefined) {
        additions.topics.push({
          ...topic,
          id: topicId,
          stageId,
          importKey: topicKey,
          position: nextTopic(),
        });
      }
      const added = lessons.filter(({ key }) => !keys.has(key));
      additions.skippedLessons += lessons.length - added.length;
      additions.lessons.push(
        ...added.map(({ key, ...lesson }) => ({
          ...toLessonFields(lesson),
          topicId,
          importKey: key,
          position: nextLesson(),
        })),
      );
    }
  }
  return additions;
}
