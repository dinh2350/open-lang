import type {
  AdminWord,
  Created,
  SaveWordRequest,
  WordDraft,
} from '@open-lang/shared';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { orRefuse } from './refusal.js';
import { dropUnused, storeSentences } from './sentence-rows.js';
import { toAdminWord, toWordFields, WITH_EXAMPLE } from './word-rows.js';

/** What an Admin does with the words of a topic. */
@Injectable()
export class AdminWordsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The words of the topic, in order. */
  async ofTopic(topicId: string): Promise<AdminWord[]> {
    const rows = await this.prisma.topicWord.findMany({
      where: { topicId },
      orderBy: [{ position: 'asc' }, { wordId: 'asc' }],
      select: {
        word: {
          include: { ...WITH_EXAMPLE, _count: { select: { topics: true } } },
        },
      },
    });
    return rows.map(({ word }) => toAdminWord(word));
  }

  /**
   * Adds a word to the topic. One with this English, part of speech and
   * meaning that is there already is taken as it is, its example too.
   */
  async add(topicId: string, word: WordDraft): Promise<Created> {
    return orRefuse(
      this.prisma.$transaction(async (transaction) => {
        const { english, partOfSpeech, meaning } = word;
        const known = await transaction.word.findUnique({
          where: {
            english_partOfSpeech_meaning: { english, partOfSpeech, meaning },
          },
          select: { id: true },
        });
        const { id } =
          known ??
          (await transaction.word.create({
            data: toWordFields(word),
            select: { id: true },
          }));
        if (known === null) await setExample(transaction, id, word.example);
        const last = await transaction.topicWord.aggregate({
          where: { topicId },
          _max: { position: true },
        });
        await transaction.topicWord.create({
          data: {
            topicId,
            wordId: id,
            position: (last._max.position ?? -1) + 1,
          },
        });
        return { id };
      }),
    );
  }

  /** Changes the word in every topic that has it. */
  async save(id: string, { word, isReviewed }: SaveWordRequest): Promise<void> {
    await orRefuse(
      this.prisma.$transaction(async (transaction) => {
        await transaction.word.update({
          where: { id },
          data: { ...toWordFields(word), isReviewed },
        });
        await setExample(transaction, id, word.example);
      }),
    );
  }

  /** Takes the word out of the topic, and deletes it once no topic has it. */
  async remove(topicId: string, wordId: string): Promise<void> {
    await orRefuse(
      this.prisma.$transaction(async (transaction) => {
        await transaction.topicWord.delete({
          where: { topicId_wordId: { topicId, wordId } },
        });
        await dropWordsWithoutTopic(transaction, [wordId]);
      }),
    );
  }
}

/** Deletes those of these words no topic has, with their examples. */
export async function dropWordsWithoutTopic(
  transaction: Prisma.TransactionClient,
  ids: readonly string[],
): Promise<void> {
  const unused = { id: { in: [...ids] }, topics: { none: {} } };
  const examples = await transaction.wordSentence.findMany({
    where: { word: unused },
    select: { sentenceId: true },
  });
  await transaction.word.deleteMany({ where: unused });
  await dropUnused(
    transaction,
    examples.map(({ sentenceId }) => sentenceId),
  );
}

/** Makes this the example of the word; a sentence a lesson has is not changed. */
async function setExample(
  transaction: Prisma.TransactionClient,
  wordId: string,
  example: WordDraft['example'],
): Promise<void> {
  const before = await transaction.wordSentence.findMany({
    where: { wordId },
    select: { sentenceId: true },
  });
  await transaction.wordSentence.deleteMany({ where: { wordId } });
  const ids = await storeSentences(transaction, example ? [example] : []);
  await transaction.wordSentence.createMany({
    data: ids.map((sentenceId, position) => ({ wordId, sentenceId, position })),
  });
  await dropUnused(
    transaction,
    before.map(({ sentenceId }) => sentenceId),
  );
}
