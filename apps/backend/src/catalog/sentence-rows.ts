import type { Sentence } from '@open-lang/shared';
import type { Prisma } from '../generated/prisma/client.js';

const textOf = ({ english, meaning }: Sentence): string =>
  JSON.stringify([english, meaning]);

/**
 * The ids of the stored sentences with these texts, in their order. Those not
 * there yet are added: a sentence is stored once.
 */
export async function storeSentences(
  transaction: Prisma.TransactionClient,
  sentences: readonly Sentence[],
): Promise<string[]> {
  if (sentences.length === 0) return [];
  await transaction.sentence.createMany({
    data: sentences.map(({ english, meaning }) => ({ english, meaning })),
    skipDuplicates: true,
  });
  const stored = await transaction.sentence.findMany({
    where: { english: { in: sentences.map(({ english }) => english) } },
    select: { id: true, english: true, meaning: true },
  });
  const idOf = new Map(stored.map((one) => [textOf(one), one.id]));
  return sentences.flatMap((sentence) => idOf.get(textOf(sentence)) ?? []);
}

/** Deletes those of these sentences that nothing has any more. */
export async function dropUnused(
  transaction: Prisma.TransactionClient,
  ids: readonly string[],
): Promise<void> {
  await transaction.sentence.deleteMany({
    where: {
      id: { in: [...ids] },
      lessons: { none: {} },
      words: { none: {} },
      said: { none: {} },
    },
  });
}
