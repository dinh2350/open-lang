/** How long a translation may trail the words it translates. */
const TRAILS_BY_MS = 2000;

/** Letters that Vietnamese uses and English does not. */
const VIETNAMESE_LETTER = /[àáâãèéêìíòóôõùúýăđĩũơưạ-ỹ]/iu;

/** Letters that no other language a customer may speak uses. */
const ONLY_VIETNAMESE_LETTER = /[ăđĩũơưạ-ỹ]/iu;

/** The language of a code, without its script or region: `zh` of `zh-Hans`. */
const baseOf = (code: string) => code.split('-', 1)[0]?.toLowerCase();

/** Letters of Vietnamese but not of English, save the `é` of café. */
const NOT_ENGLISH_LETTER = /[àáâãèêìíòóôõùúýăđĩũơưạ-ỹ]/iu;

/** The languages a customer may speak whose own letters Vietnamese shares. */
const SHARES_LETTERS: ReadonlySet<string | undefined> = new Set([
  'fr',
  'de',
  'es',
]);

/** How much of what was heard is kept, in letters, to know an echo by. */
const ECHO_LETTERS = 200;

const lettersOf = (text: string) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]/gu, '');

export function isSameLanguage(one: string, other: string): boolean {
  return baseOf(one) === baseOf(other);
}

/**
 * `owed`: a translation the session owes. `stray`: words it does not. `early`:
 * perhaps a translation that came before the words it translates were heard;
 * what is heard next tells.
 */
export type Verdict = 'owed' | 'early' | 'stray';

/**
 * Tells the translations a session owes from its stray words. Words already in
 * the language a session translates into need no translation, yet now and then
 * Gemini translates them the other way, which the other session does already.
 * It labels those with the language asked for, so its label is no help: what
 * tells is the language last heard.
 */
export class StrayWords {
  private readonly onlyVietnamese: RegExp;
  private heardLanguage = '';
  /** The letters last heard in the target language, which need no translation. */
  private heardOnTarget = '';
  /** When words that need this session were last heard. */
  private neededAt = Number.NEGATIVE_INFINITY;
  /** What the last words were, and so the voice that comes with them. */
  verdict: Verdict = 'owed';

  /** `customer` is the language that is spoken besides Vietnamese. */
  constructor(
    private readonly target: string,
    customer: string,
  ) {
    this.onlyVietnamese = SHARES_LETTERS.has(baseOf(customer))
      ? ONLY_VIETNAMESE_LETTER
      : NOT_ENGLISH_LETTER;
  }

  /**
   * Takes in what was heard; gives the language it was in. Gemini now and then
   * labels Vietnamese as the customer's language, so its letters come first.
   */
  hear(text: string, label = this.heardLanguage): string {
    const language = this.onlyVietnamese.test(text.normalize('NFC'))
      ? 'vi'
      : label;
    this.heardLanguage = language;
    if (isSameLanguage(language, this.target)) {
      this.heardOnTarget = (this.heardOnTarget + lettersOf(text)).slice(
        -ECHO_LETTERS,
      );
    } else if (text !== '') {
      this.heardOnTarget = '';
      this.neededAt = Date.now();
    }
    return language;
  }

  /** What a piece of a session's output is. */
  judge(text: string): Verdict {
    // A number looks the same in every language: it goes with what it follows.
    if (/\p{L}/u.test(text)) this.verdict = this.judgeWords(text);
    return this.verdict;
  }

  private judgeWords(text: string): Verdict {
    const isNeeded =
      this.heardLanguage !== '' &&
      !isSameLanguage(this.heardLanguage, this.target);
    if (isNeeded) return 'owed';
    if (!this.looksOnTarget(text)) return 'stray';
    if (Date.now() - this.neededAt <= TRAILS_BY_MS) return 'owed';
    return this.heardOnTarget.includes(lettersOf(text)) ? 'stray' : 'early';
  }

  private looksOnTarget(text: string): boolean {
    const look = text.normalize('NFC');
    return isSameLanguage(this.target, 'vi')
      ? VIETNAMESE_LETTER.test(look)
      : !ONLY_VIETNAMESE_LETTER.test(look);
  }
}
