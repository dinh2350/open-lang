/** The other way to write a short form, the longer endings first. */
const SHORT_FORMS: readonly (readonly [RegExp, string])[] = [
  [/^can't$|^cannot$/, 'can not'],
  [/^won't$/, 'will not'],
  [/n't$/, ' not'],
  [/'m$/, ' am'],
  [/'re$/, ' are'],
  [/'ve$/, ' have'],
  [/'ll$/, ' will'],
  [/'d$/, ' would'],
  [/'s$/, ' is'],
];

/** The words a line is written with, as they are compared: "It's" is two. */
function tokensOf(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll('’', "'")
    .split(/[\s\-–—]+/)
    .map((word) => word.replaceAll(/[^\p{L}\p{N}']/gu, ''))
    .flatMap((word) => {
      const form = SHORT_FORMS.find(([ending]) => ending.test(word));
      return (form ? word.replace(form[0], form[1]) : word).split(' ');
    })
    .filter((token) => /[\p{L}\p{N}]/u.test(token));
}

/**
 * For each token of `target`, whether it is in the longest run of tokens that
 * both have in the same order.
 */
function commonTokens(
  target: readonly string[],
  other: readonly string[],
): boolean[] {
  // lengths[i][j]: the longest common run of target from i and other from j.
  const lengths = Array.from({ length: target.length + 1 }, () =>
    Array.from({ length: other.length + 1 }, () => 0),
  );
  for (let i = target.length - 1; i >= 0; i--) {
    for (let j = other.length - 1; j >= 0; j--) {
      lengths[i][j] =
        target[i] === other[j]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const common = target.map(() => false);
  let i = 0;
  let j = 0;
  while (i < target.length && j < other.length) {
    if (target[i] === other[j]) {
      common[i] = true;
      i += 1;
      j += 1;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return common;
}

/** One word of a sentence, as it is written, and whether it was heard. */
export interface HeardWord {
  readonly word: string;
  readonly isHeard: boolean;
}

/**
 * The words of `sentence`, each with whether `typed` has it in its place. Case,
 * punctuation and short forms ("I'm", "I am") make no difference.
 */
export function heardWords(sentence: string, typed: string): HeardWord[] {
  const words = sentence
    .split(/\s+/)
    .map((word) => ({ word, tokens: tokensOf(word) }))
    .filter(({ tokens }) => tokens.length > 0);
  const common = commonTokens(
    words.flatMap(({ tokens }) => tokens),
    tokensOf(typed),
  );
  let from = 0;
  return words.map(({ word, tokens }) => {
    const heard = common.slice(from, from + tokens.length);
    from += tokens.length;
    return { word, isHeard: heard.every(Boolean) };
  });
}

/** How much of a sentence has to be there: a name may be another one. */
const SHARE_SAID = 0.7;
/** How many words said in between, such as "um", are passed over. */
const ROOM_FOR_MORE = 1.5;

/** Whether `text` has the sentence, or nearly all of it, in one place. */
export function saysSentence(text: string, sentence: string): boolean {
  const target = tokensOf(sentence);
  if (target.length === 0) return false;
  const said = tokensOf(text);
  const enough = Math.ceil(target.length * SHARE_SAID);
  const width = Math.ceil(target.length * ROOM_FOR_MORE);
  const lastStart = Math.max(0, said.length - width);
  for (let start = 0; start <= lastStart; start++) {
    const common = commonTokens(target, said.slice(start, start + width));
    if (common.filter(Boolean).length >= enough) return true;
  }
  return false;
}
