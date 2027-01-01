import {
  type AdminCatalog,
  adminCatalogSchema,
  type AdminLesson,
  type AdminTopic,
  adminTopicSchema,
  type CatalogLevel,
  type Created,
  type LessonCounts,
  type LessonDraft,
  type NewPath,
  type OrderRequest,
  type PathDraft,
  type SaveLessonRequest,
  type SetStatusRequest,
  type SetStatusResponse,
  type StageDraft,
  TOPIC_TEST_PREFIX,
  type TopicDraft,
} from '@open-lang/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { IN_ORDER, toAdminLesson, toLessonFields } from './catalog-rows.js';

/** What is asked of the tables of all levels alike. */
interface PartTable {
  delete(query: { where: { id: string } }): Promise<unknown>;
}

/** The message and the code of a refused write, for what an Admin does wrong. */
function refusal(error: unknown): unknown {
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

async function orRefuse<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    throw refusal(error);
  }
}

const after = (last: { readonly position: number } | null): number =>
  (last?.position ?? -1) + 1;

const LAST = {
  orderBy: { position: 'desc' },
  select: { position: true },
} as const;

/** What an Admin does with the paths, their stages, topics and lessons. */
@Injectable()
export class AdminCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /** All there is, drafts too, with how many lessons each topic has. */
  async tree(): Promise<AdminCatalog> {
    const [paths, groups] = await Promise.all([
      this.prisma.learningPath.findMany({
        orderBy: IN_ORDER,
        include: {
          stages: {
            orderBy: IN_ORDER,
            include: { topics: { orderBy: IN_ORDER } },
          },
        },
      }),
      this.prisma.catalogLesson.groupBy({
        by: ['topicId', 'status', 'isReviewed'],
        _count: true,
      }),
    ]);
    const countsOf = new Map<string, LessonCounts>();
    for (const { topicId, status, isReviewed, _count } of groups) {
      const { lessons, published, reviewed } =
        countsOf.get(topicId) ?? NO_LESSONS;
      countsOf.set(topicId, {
        lessons: lessons + _count,
        published: published + (status === 'published' ? _count : 0),
        reviewed: reviewed + (isReviewed ? _count : 0),
      });
    }
    return adminCatalogSchema.parse({
      paths: paths.map((path) => ({
        ...path,
        stages: path.stages.map((stage) => ({
          ...stage,
          topics: stage.topics.map((topic) => ({
            ...topic,
            reference: topic.reference ?? undefined,
            counts: countsOf.get(topic.id) ?? NO_LESSONS,
          })),
        })),
      })),
    });
  }

  /** The topic with its lessons, drafts too. */
  async topic(id: string): Promise<AdminTopic> {
    const topic = await orRefuse(
      this.prisma.pathTopic.findUniqueOrThrow({
        where: { id },
        include: { lessons: { orderBy: IN_ORDER } },
      }),
    );
    return adminTopicSchema.parse({
      ...topic,
      reference: topic.reference ?? undefined,
      lessons: topic.lessons.map(toAdminLesson),
    });
  }

  async addPath(path: NewPath): Promise<Created> {
    const last = await this.prisma.learningPath.findFirst(LAST);
    return orRefuse(
      this.prisma.learningPath.create({
        data: { ...path, position: after(last) },
        select: { id: true },
      }),
    );
  }

  async addStage(pathId: string, stage: StageDraft): Promise<Created> {
    const last = await this.prisma.pathStage.findFirst({
      where: { pathId },
      ...LAST,
    });
    return orRefuse(
      this.prisma.pathStage.create({
        data: { ...stage, pathId, position: after(last) },
        select: { id: true },
      }),
    );
  }

  async addTopic(stageId: string, topic: TopicDraft): Promise<Created> {
    const last = await this.prisma.pathTopic.findFirst({
      where: { stageId },
      ...LAST,
    });
    return orRefuse(
      this.prisma.pathTopic.create({
        data: { ...topic, stageId, position: after(last) },
        select: { id: true },
      }),
    );
  }

  /** A new lesson is a draft no teacher has read. */
  async addLesson(topicId: string, lesson: LessonDraft): Promise<Created> {
    const last = await this.prisma.catalogLesson.findFirst({
      where: { topicId },
      ...LAST,
    });
    return orRefuse(
      this.prisma.catalogLesson.create({
        data: { ...toLessonFields(lesson), topicId, position: after(last) },
        select: { id: true },
      }),
    );
  }

  async savePath(id: string, path: PathDraft): Promise<void> {
    await orRefuse(
      this.prisma.learningPath.update({ where: { id }, data: path }),
    );
  }

  async saveStage(id: string, stage: StageDraft): Promise<void> {
    await orRefuse(
      this.prisma.pathStage.update({ where: { id }, data: stage }),
    );
  }

  async saveTopic(id: string, topic: TopicDraft): Promise<void> {
    await orRefuse(
      this.prisma.pathTopic.update({
        where: { id },
        data: { ...topic, reference: topic.reference ?? null },
      }),
    );
  }

  /** Saves the lesson. `409` when someone saved it since it was read. */
  async saveLesson(
    id: string,
    { lesson, isReviewed, updatedAt }: SaveLessonRequest,
  ): Promise<AdminLesson> {
    const { count } = await this.prisma.catalogLesson.updateMany({
      where: { id, updatedAt: new Date(updatedAt) },
      data: { ...toLessonFields(lesson), isReviewed },
    });
    const stored = await orRefuse(
      this.prisma.catalogLesson.findUniqueOrThrow({ where: { id } }),
    );
    if (count === 0) {
      throw new ConflictException('Someone else has changed this lesson.');
    }
    return toAdminLesson(stored);
  }

  /**
   * Deletes a part. `409` for a lesson that is published or that a User had,
   * and for a part that still holds others: hiding is for those.
   */
  async remove(level: CatalogLevel, id: string): Promise<void> {
    if (level === 'lesson') await this.refuseIfUsed(id);
    const tables: Record<CatalogLevel, PartTable> = {
      path: this.prisma.learningPath,
      stage: this.prisma.pathStage,
      topic: this.prisma.pathTopic,
      lesson: this.prisma.catalogLesson,
    };
    try {
      await tables[level].delete({ where: { id } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException('It is not empty.');
      }
      throw refusal(error);
    }
  }

  private async refuseIfUsed(id: string): Promise<void> {
    const lesson = await orRefuse(
      this.prisma.catalogLesson.findUniqueOrThrow({
        where: { id },
        select: { status: true, topicId: true },
      }),
    );
    // The test of its topic is made of it, so having that is having it.
    const lessonId = { in: [id, `${TOPIC_TEST_PREFIX}${lesson.topicId}`] };
    const [conversations, milestones] = await Promise.all([
      this.prisma.conversation.count({ where: { lessonId } }),
      this.prisma.lessonMilestone.count({ where: { lessonId } }),
    ]);
    if (lesson.status === 'published' || conversations + milestones > 0) {
      throw new ConflictException('Members have or had this lesson.');
    }
  }

  /** Puts the parts of one parent in this order. `409` when these are not all of them. */
  async order({ level, ids }: OrderRequest): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const siblings = await siblingsOf(transaction, level, ids[0]);
      const named = new Set(ids);
      if (
        named.size !== ids.length ||
        siblings.length !== ids.length ||
        !siblings.every(({ id }) => named.has(id))
      ) {
        throw new ConflictException('The catalog has changed meanwhile.');
      }
      for (const [position, id] of ids.entries()) {
        const change = { where: { id }, data: { position } };
        if (level === 'path') await transaction.learningPath.update(change);
        if (level === 'stage') await transaction.pathStage.update(change);
        if (level === 'topic') await transaction.pathTopic.update(change);
        if (level === 'lesson') await transaction.catalogLesson.update(change);
      }
    });
  }

  /** Publishes or hides every lesson of the part. */
  async setStatus({
    level,
    id,
    status,
  }: SetStatusRequest): Promise<SetStatusResponse> {
    const inPart: Record<CatalogLevel, Prisma.CatalogLessonWhereInput> = {
      path: { topic: { stage: { pathId: id } } },
      stage: { topic: { stageId: id } },
      topic: { topicId: id },
      lesson: { id },
    };
    const { count } = await this.prisma.catalogLesson.updateMany({
      where: { ...inPart[level], status: { not: status } },
      data: { status },
    });
    return { changed: count };
  }
}

const NO_LESSONS: LessonCounts = { lessons: 0, published: 0, reviewed: 0 };

/** The parts beside the one with this id, itself too. */
async function siblingsOf(
  transaction: Prisma.TransactionClient,
  level: CatalogLevel,
  id: string,
): Promise<{ id: string }[]> {
  const beside = { some: { id } };
  const select = { id: true };
  switch (level) {
    case 'path':
      return transaction.learningPath.findMany({ select });
    case 'stage':
      return transaction.pathStage.findMany({
        where: { path: { stages: beside } },
        select,
      });
    case 'topic':
      return transaction.pathTopic.findMany({
        where: { stage: { topics: beside } },
        select,
      });
    case 'lesson':
      return transaction.catalogLesson.findMany({
        where: { topic: { lessons: beside } },
        select,
      });
  }
}
