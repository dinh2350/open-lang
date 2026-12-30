/**
 * What would end a line, or act as a control, in a text the model reads:
 * every control character (newline, tab, escape...) and the Unicode line and
 * paragraph separators.
 */
const BREAKS_A_LINE = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

/** A text on one line: each newline or control character becomes a space. */
export function oneLine(text: string): string {
  return text.replace(BREAKS_A_LINE, ' ');
}
