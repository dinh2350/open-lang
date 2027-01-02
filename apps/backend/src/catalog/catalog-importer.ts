import { randomUUID } from 'node:crypto';
import {
  type ImportFile,
  importFileSchema,
  importProblems,
  type ImportResult,
  type Sentence,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toLessonFields } from './catalog-rows.js';
import { storeSentences } from './sentence-rows.js';
import { toWordFields } from './word-rows.js';

/** A hosted database takes its time over the hundreds of lessons of a file. */
const TRANSACTION = { maxWait: 10_000, timeout: 60_000 };

type ImportWord =
  ImportFile['stages'][number]['topics'][number]['words'][number];

type WordText = Pick<ImportWord, 'english' | 'partOfSpeech' | 'meaning'>;

/** What of a file the catalog does not have yet, as it is stored. */
interface Additions {
  readonly stages: Prisma.PathStageCreateManyInput[];
  readonly topics: Prisma.PathTopicCreateManyInput[];
  readonly lessons: Prisma.CatalogLessonCreateManyInput[];
  readonly sentences: {
    readonly lessonId: string;
    readonly position: number;
    readonly sentence: Sentence;
  }[];
  readonly words: {
    readonly topicId: string;
    readonly position: number;
    readonly word: ImportWord;
  }[];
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
        added: { stages: 0, topics: 0, lessons: 0, words: 0 },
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
              words: {
                select: {
                  position: true,
                  word: {
                    select: {
                      importKey: true,
                      english: true,
                      partOfSpeech: true,
                      meaning: true,
                    },
                  },
                },
              },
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
  await writeSentences(transaction, additions.sentences);
  await writeWords(transaction, additions.words);
  return resultOf(additions);
}

const resultOf = ({
  stages,
  topics,
  lessons,
  words,
  skippedLessons,
}: Additions): ImportResult => ({
  problems: [],
  added: {
    stages: stages.length,
    topics: topics.length,
    lessons: lessons.length,
    words: words.length,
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
    sentences: [],
    words: [],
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
    for (const { key: topicKey, lessons, words, ...topic } of topics) {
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
      for (const { key, sentences, ...lesson } of added) {
        const id = randomUUID();
        additions.lessons.push({
          ...toLessonFields(lesson),
          id,
          topicId,
          importKey: key,
          position: nextLesson(),
        });
        additions.sentences.push(
          ...sentences.map((sentence, position) => ({
            lessonId: id,
            position,
            sentence,
          })),
        );
      }
      additions.words.push(...newWords(words, topicId, storedTopic?.words));
    }
  }
  return additions;
}

/** The words of the file the topic does not have, after those it has. */
function newWords(
  words: readonly ImportWord[],
  topicId: string,
  stored: readonly {
    readonly position: number;
    readonly word: WordText & { readonly importKey: string | null };
  }[] = [],
): Additions['words'] {
  const known = new Set(
    stored.flatMap(({ word }) => [word.importKey, textOf(word)]),
  );
  const next = positionsAfter(stored);
  return words
    .filter((word) => !known.has(word.key) && !known.has(textOf(word)))
    .map((word) => ({ topicId, position: next(), word }));
}

async function writeSentences(
  transaction: Prisma.TransactionClient,
  places: Additions['sentences'],
): Promise<void> {
  const ids = await storeSentences(
    transaction,
    places.map(({ sentence }) => sentence),
  );
  await transaction.lessonSentence.createMany({
    data: places.map(({ lessonId, position }, index) => ({
      lessonId,
      position,
      sentenceId: ids[index],
    })),
  });
}

/**
 * Puts the words in their topics. One that is there already, by its key or as
 * an Admin wrote it, stays as it is, with its example.
 */
async function writeWords(
  transaction: Prisma.TransactionClient,
  places: Additions['words'],
): Promise<void> {
  const byKey = new Map(places.map(({ word }) => [word.key, word]));
  const words = [...byKey.values()];
  const created = await transaction.word.createManyAndReturn({
    data: words.map((word) => ({ ...toWordFields(word), importKey: word.key })),
    skipDuplicates: true,
    select: { id: true, importKey: true },
  });
  const isNew = new Set(created.map(({ importKey }) => importKey));
  const stored = await transaction.word.findMany({
    where: {
      OR: [
        { importKey: { in: [...byKey.keys()] } },
        { english: { in: words.map(({ english }) => english) } },
      ],
    },
    select: {
      id: true,
      importKey: true,
      english: true,
      partOfSpeech: true,
      meaning: true,
    },
  });
  const idOf = new Map(
    stored.flatMap(({ id, importKey, ...text }) => [
      [textOf(text), id] as const,
      [importKey ?? '', id] as const,
    ]),
  );
  const idOfWord = (word: ImportWord) =>
    idOf.get(word.key) ?? idOf.get(textOf(word)) ?? '';
  await transaction.topicWord.createMany({
    data: places.map(({ topicId, position, word }) => ({
      topicId,
      position,
      wordId: idOfWord(word),
    })),
    skipDuplicates: true,
  });
  const shown = words.flatMap((word) =>
    word.example !== undefined && isNew.has(word.key)
      ? [{ wordId: idOfWord(word), example: word.example }]
      : [],
  );
  const sentenceIds = await storeSentences(
    transaction,
    shown.map(({ example }) => example),
  );
  await transaction.wordSentence.createMany({
    data: shown.map(({ wordId }, index) => ({
      wordId,
      sentenceId: sentenceIds[index],
      position: 0,
    })),
  });
}

const textOf = ({ english, partOfSpeech, meaning }: WordText): string =>
  JSON.stringify([english, partOfSpeech, meaning]);
