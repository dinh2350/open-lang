import {
  type HeardWord,
  heardWords,
  type LearningPath,
  type Lesson,
  lessonsOfTopics,
} from '@open-lang/shared';
import { shuffled } from './random';

/** How many sentences one dictation has. */
export const DICTATION_SENTENCES = 8;
/** A shorter sentence is hardly anything to listen for. */
const FEWEST_WORDS = 3;

export interface DictationSentence {
  readonly english: string;
  readonly meaning: string;
  readonly topic: Lesson['topic'];
}

/**
 * The sentences of a stage that can be written down. One with figures is left
 * out: "9" and "nine" are both right.
 */
export function suitableSentences({
  topics,
}: LearningPath['stages'][number]): DictationSentence[] {
  // A role play has the sentences of its lessons again.
  const byEnglish = new Map(
    lessonsOfTopics(topics).flatMap(({ topic, sentences }) =>
      sentences.map(({ english, meaning }) => [
        english,
        { english, meaning, topic },
      ]),
    ),
  );
  return [...byEnglish.values()].filter(
    ({ english }) =>
      !/\d/.test(english) && english.split(' ').length >= FEWEST_WORDS,
  );
}

/**
 * Sentences of the stage the Member is learning, which is that of their next
 * lesson, or the first when there is none.
 */
export function dictationOf(
  { stages }: LearningPath,
  next: Pick<Lesson, 'topic'> | undefined,
  random: () => number,
): DictationSentence[] {
  const stage =
    stages.find(({ topics }) => topics.some(({ id }) => id === next?.topic)) ??
    stages[0];
  return shuffled(suitableSentences(stage), random).slice(
    0,
    DICTATION_SENTENCES,
  );
}

const withoutMarks = (word: string) =>
  word.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '');

/** Whether the word is a name: a capital that nothing else explains. */
function isName(word: string, before: string | undefined): boolean {
  return (
    before !== undefined &&
    !/[.!?]["”]?$/.test(before) &&
    /^\P{L}*\p{Lu}/u.test(word) &&
    !/^\P{L}*I\b/u.test(word)
  );
}

/**
 * The words of the sentence, each with whether the Member wrote it down. How a
 * name is spelled cannot be heard, so names always count, and a short form
 * needs no apostrophe.
 */
export function checkDictation(english: string, typed: string): HeardWord[] {
  const shortForms = new Map(
    english
      .split(/\s+/)
      .filter((word) => /['’]/.test(word))
      .map((word) => [withoutMarks(word), word]),
  );
  const written = typed
    .split(/\s+/)
    .map((word) => shortForms.get(withoutMarks(word)) ?? word)
    .join(' ');
  return heardWords(english, written).map(
    ({ word, isHeard }, index, words) => ({
      word,
      isHeard: isHeard || isName(word, words[index - 1]?.word),
    }),
  );
}
