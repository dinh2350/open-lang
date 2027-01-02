import type { LessonDraft } from '@open-lang/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { dropUnused, storeSentences } from './sentence-rows.js';

type DraftSentence = LessonDraft['sentences'][number];

/**
 * Gives the lesson these sentences, in this order. One that was there and has
 * another text now is changed in every lesson that has it, unless it is for
 * this lesson alone.
 */
export async function setSentences(
  transaction: Prisma.TransactionClient,
  lessonId: string,
  sentences: readonly DraftSentence[],
): Promise<void> {
  const links = await transaction.lessonSentence.findMany({
    where: { lessonId },
    select: {
      sentence: { select: { id: true, english: true, meaning: true } },
    },
  });
  const before = new Map(links.map(({ sentence }) => [sentence.id, sentence]));
  for (const { id, english, meaning, isForThisLesson } of sentences) {
    const stored = before.get(id ?? '');
    const isSame = stored?.english === english && stored.meaning === meaning;
    if (stored === undefined || isSame || isForThisLesson === true) continue;
    await changeEverywhere(transaction, lessonId, stored.id, {
      english,
      meaning,
    });
  }
  const ids = await storeSentences(transaction, sentences);
  await transaction.lessonSentence.deleteMany({ where: { lessonId } });
  await transaction.lessonSentence.createMany({
    data: ids.map((sentenceId, position) => ({
      lessonId,
      sentenceId,
      position,
    })),
  });
  await dropUnused(transaction, [...before.keys()]);
}

/**
 * Changes the text of a sentence. One with the new text may be there already:
 * then this lesson alone takes that one, and the others keep theirs.
 */
async function changeEverywhere(
  transaction: Prisma.TransactionClient,
  lessonId: string,
  id: string,
  text: { readonly english: string; readonly meaning: string },
): Promise<void> {
  const twin = await transaction.sentence.findUnique({
    where: { english_meaning: text },
    select: { id: true },
  });
  if (twin !== null) return;
  await transaction.sentence.update({ where: { id }, data: text });
  // An Admin who has one of them open is told that it changed.
  await transaction.catalogLesson.updateMany({
    where: { id: { not: lessonId }, sentences: { some: { sentenceId: id } } },
    data: { updatedAt: new Date() },
  });
}
