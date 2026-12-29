import {
  lessonById,
  type LessonProgress,
  LESSONS,
  saidAlone,
  TOPIC_TESTS,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** The lessons whose sentences are known: a deleted or written one is not. */
const CATALOG_IDS = [...LESSONS, ...TOPIC_TESTS].map(({ id }) => id);

/** Finds what each User has said alone of the lessons they had. */
@Injectable()
export class LessonProgressService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The lessons of the catalog of which the User said a sentence alone, in the
   * order they were first had. It reads the stored turns each time, so a lesson
   * had before this was measured counts too.
   */
  async of(userId: string): Promise<LessonProgress[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: { userId, mode: 'lesson', lessonId: { in: CATALOG_IDS } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        lessonId: true,
        turns: {
          orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
          select: { role: true, text: true },
        },
      },
    });
    const saidOf = new Map<string, Set<string>>();
    for (const { lessonId, turns } of conversations) {
      const lesson = lessonById(lessonId ?? undefined);
      if (lesson === undefined) continue;
      const sentences = lesson.sentences.map(({ english }) => english);
      const said = saidOf.get(lesson.id) ?? new Set();
      for (const sentence of saidAlone(sentences, turns)) said.add(sentence);
      saidOf.set(lesson.id, said);
    }
    return [...saidOf]
      .filter(([, said]) => said.size > 0)
      .map(([lessonId, said]) => ({
        lessonId,
        said: (lessonById(lessonId)?.sentences ?? [])
          .map(({ english }) => english)
          .filter((english) => said.has(english)),
      }));
  }
}
