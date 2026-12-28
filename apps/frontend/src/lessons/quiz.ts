import type { LearnerItemView } from '@open-lang/shared';

/** How many meanings each question offers. */
export const QUIZ_CHOICES = 4;

export interface Question {
  /** The English the question is about. */
  readonly prompt: string;
  /** Meanings in Vietnamese, one of them right. */
  readonly choices: readonly string[];
  /** The place of the right meaning in `choices`. */
  readonly answer: number;
}

/** A copy of `values` in an order picked by `random`, which gives [0, 1). */
function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const rest = [...values];
  const order: T[] = [];
  while (rest.length > 0) {
    order.push(...rest.splice(Math.floor(random() * rest.length), 1));
  }
  return order;
}

/**
 * One question per item, in a random order, each with the item's meaning
 * among others the Member was taught. None when there are fewer different
 * meanings than a question offers.
 */
export function buildQuiz(
  items: readonly Pick<LearnerItemView, 'english' | 'meaning'>[],
  random: () => number,
): Question[] {
  const meanings = [...new Set(items.map(({ meaning }) => meaning))];
  if (meanings.length < QUIZ_CHOICES) return [];
  return shuffled(items, random).map(({ english, meaning }) => {
    const others = shuffled(
      meanings.filter((other) => other !== meaning),
      random,
    ).slice(0, QUIZ_CHOICES - 1);
    const choices = shuffled([meaning, ...others], random);
    return { prompt: english, choices, answer: choices.indexOf(meaning) };
  });
}

/**
 * Four phrases with different meanings to pair up, and the meanings in an
 * order of their own. The Member has at least that many: the page checks.
 */
export function matchingPairs(
  items: readonly LearnerItemView[],
  random: () => number,
): { pairs: LearnerItemView[]; meanings: string[] } {
  const byMeaning = new Map(
    shuffled(items, random).map((item) => [item.meaning, item]),
  );
  const pairs = [...byMeaning.values()].slice(0, QUIZ_CHOICES);
  return {
    pairs,
    meanings: shuffled(
      pairs.map(({ meaning }) => meaning),
      random,
    ),
  };
}
