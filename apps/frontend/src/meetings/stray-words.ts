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

export function isSameLanguage(one: string, other: string): boolean {
  return baseOf(one) === baseOf(other);
}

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
  /** When words that need this session were last heard. */
  private neededAt = Number.NEGATIVE_INFINITY;
  /** Whether the last words, and so the voice that comes with them, stray. */
  isStraying = false;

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
    if (text !== '' && !isSameLanguage(language, this.target)) {
      this.neededAt = Date.now();
    }
    return language;
  }

  /** Whether these words are not a translation the session owes. */
  strays(text: string): boolean {
    this.isStraying =
      isSameLanguage(this.heardLanguage, this.target) &&
      (Date.now() - this.neededAt > TRAILS_BY_MS || !this.isLate(text));
    return this.isStraying;
  }

  /** Whether these words, by their look, end the translation from before. */
  private isLate(text: string): boolean {
    // A number looks the same in every language: it goes with what it follows.
    if (!/\p{L}/u.test(text)) return !this.isStraying;
    const look = text.normalize('NFC');
    return isSameLanguage(this.target, 'vi')
      ? VIETNAMESE_LETTER.test(look)
      : !ONLY_VIETNAMESE_LETTER.test(look);
  }
}
