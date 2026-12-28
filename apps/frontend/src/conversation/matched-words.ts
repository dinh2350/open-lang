/** A word as it is compared: without case or punctuation. */
function plain(word: string): string {
  return word
    .toLowerCase()
    .replaceAll('’', "'")
    .replaceAll(/[^\p{L}\p{N}']/gu, '');
}

/** The words of a line, those with no letter or digit left out. */
export function wordsOf(line: string): string[] {
  return line.split(/\s+/).filter((word) => plain(word) !== '');
}

/**
 * How many leading words of `target` were said, in order, in `said`. Words
 * said in between are passed over; a word said out of turn does not count.
 */
export function matchedWords(target: string, said: string): number {
  const spoken = wordsOf(said).map(plain);
  let from = 0;
  let matched = 0;
  for (const word of wordsOf(target)) {
    const found = spoken.indexOf(plain(word), from);
    if (found === -1) break;
    from = found + 1;
    matched += 1;
  }
  return matched;
}
