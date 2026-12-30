import { mistakeGroupSchema, NOTE_LIMITS } from '@open-lang/shared';
import { z } from 'zod';

/** The most mistakes kept of one Conversation. */
export const MOST_MISTAKES = 5;

/** One mistake, as the model answers it. */
export const foundMistakeSchema = z.object({
  group: mistakeGroupSchema,
  /** The words of the User that are wrong. */
  said: z.string().trim().min(1).max(NOTE_LIMITS.said),
  /** The same, said right. */
  english: z.string().trim().min(1).max(NOTE_LIMITS.english),
  /** Why, in Vietnamese. */
  meaning: z.string().trim().min(1).max(NOTE_LIMITS.meaning),
});

export type FoundMistake = Readonly<z.infer<typeof foundMistakeSchema>>;

/** The words alone, to compare what was said whatever its punctuation. */
export function wordsOf(text: string): string {
  return (
    text
      .toLowerCase()
      .replaceAll('’', "'")
      .match(/[\p{L}\p{N}']+/gu)
      ?.join(' ') ?? ''
  );
}

/** Whether `text` has all the words of `part`, together and in order. */
export function hasWords(text: string, part: string): boolean {
  return ` ${wordsOf(text)} `.includes(` ${wordsOf(part)} `);
}

/**
 * The mistakes that can be trusted: the User did say the words, more than one,
 * and the right sentence is another one. A model may quote what nobody said.
 */
export function trueMistakes(
  found: readonly FoundMistake[],
  turns: readonly { role: 'agent' | 'user'; text: string }[],
): FoundMistake[] {
  const spoken = turns.filter(({ role }) => role === 'user');
  const kept = new Map<string, FoundMistake>();
  for (const mistake of found) {
    const said = wordsOf(mistake.said);
    if (
      said.includes(' ') &&
      said !== wordsOf(mistake.english) &&
      !kept.has(said) &&
      spoken.some(({ text }) => hasWords(text, mistake.said))
    ) {
      kept.set(said, mistake);
    }
  }
  return [...kept.values()].slice(0, MOST_MISTAKES);
}
