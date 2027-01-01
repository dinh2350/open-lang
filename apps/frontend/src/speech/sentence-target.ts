/** A sound, whether it carries its syllable, and how else it may be said. */
type Phone = readonly [
  ipa: string,
  nucleus: number,
  others: readonly (readonly [ipa: string, weight: number])[],
];
type Syllable = readonly [stress: number, phones: readonly Phone[]];

/** The syllables of each word, by the word in lower case. */
export type WordSounds = Readonly<Record<string, readonly Syllable[]>>;

const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

/**
 * What the scorer compares a recording of the sentence with, in the form of
 * `phones_for` of the Python package. None when the sounds of a word are not
 * known, as in a sentence an Admin wrote since they were made.
 */
export function sentenceTarget(
  english: string,
  sounds: WordSounds,
): object | undefined {
  const words = [...english.matchAll(WORD)].map(({ 0: text, index }) => ({
    text,
    char_span: [index, index + text.length],
    syllables: Object.hasOwn(sounds, text.toLowerCase())
      ? sounds[text.toLowerCase()].map(syllableTarget)
      : [],
    alternatives: [],
    uncertain: false,
    oov: false,
  }));
  if (words.some(({ syllables }) => syllables.length === 0)) return undefined;
  return {
    format: 'pronunciada-target',
    version: 1,
    lang: 'en',
    text: english,
    warnings: [],
    words,
  };
}

const syllableTarget = ([stress, phones]: Syllable) => ({
  text: '',
  stress,
  tone: null,
  tone_lexical: null,
  tone_alts: [],
  phones: phones.map(([ipa, nucleus, alts]) => ({
    ipa,
    nucleus: nucleus === 1,
    alts,
    tense: null,
    length: null,
  })),
});
