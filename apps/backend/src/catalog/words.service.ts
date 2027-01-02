import {
  type TopicWords,
  topicWordsSchema,
  type WordTopics,
  wordTopicsSchema,
} from '@open-lang/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { IN_ORDER } from './catalog-rows.js';
import { toWord, WITH_EXAMPLE } from './word-rows.js';

/** A topic is there to read once one of its lessons is published. */
const READABLE = {
  lessons: { some: { status: 'published' } },
  words: { some: {} },
} as const;

/** The words Members learn, by topic. */
@Injectable()
export class WordsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The topics that have words, in their paths and stages. */
  async topics(): Promise<WordTopics> {
    const paths = await this.prisma.learningPath.findMany({
      where: { stages: { some: { topics: { some: READABLE } } } },
      orderBy: IN_ORDER,
      include: {
        stages: {
          where: { topics: { some: READABLE } },
          orderBy: IN_ORDER,
          include: {
            topics: {
              where: READABLE,
              orderBy: IN_ORDER,
              include: { _count: { select: { words: true } } },
            },
          },
        },
      },
    });
    return wordTopicsSchema.parse({
      paths: paths.map(({ stages, ...path }) => ({
        ...path,
        stages: stages.map(({ topics, ...stage }) => ({
          ...stage,
          topics: topics.map(({ _count, ...topic }) => ({
            ...topic,
            wordCount: _count.words,
          })),
        })),
      })),
    });
  }

  /** The words of the topic. `404` when there is nothing to read. */
  async ofTopic(id: string): Promise<TopicWords> {
    const topic = await this.prisma.pathTopic.findFirst({
      where: { id, ...READABLE },
      select: {
        title: true,
        words: {
          orderBy: [{ position: 'asc' }, { wordId: 'asc' }],
          select: { word: { include: WITH_EXAMPLE } },
        },
      },
    });
    if (topic === null) throw new NotFoundException('There is no such topic.');
    return topicWordsSchema.parse({
      title: topic.title,
      words: topic.words.map(({ word }) => toWord(word)),
    });
  }
}
