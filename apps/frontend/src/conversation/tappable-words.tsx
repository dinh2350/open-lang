import { Link } from '@astryxdesign/core/Link';
import { Fragment, type ReactNode } from 'react';

/**
 * A word: letters and digits, with the apostrophes and hyphens inside it. The
 * group keeps the words in what `split` returns, at the odd places.
 */
const WORD = /([\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*)/u;

/**
 * `text` as it is written, with each word a button that calls `onWord` with
 * the word alone, without the punctuation around it.
 */
export function TappableWords({
  text,
  onWord,
}: {
  readonly text: string;
  readonly onWord: (word: string) => void;
}): ReactNode {
  let offset = 0;
  return text.split(WORD).map((part, index) => {
    const isWord = index % 2 === 1;
    // The text between two words is empty at the start of a line that opens
    // with a word, so the place alone would not tell the two apart.
    const key = `${isWord ? 'word' : 'gap'}-${String(offset)}`;
    offset += part.length;
    if (!isWord) {
      return <Fragment key={key}>{part}</Fragment>;
    }
    return (
      <Link
        key={key}
        type="inherit"
        color="inherit"
        onClick={() => {
          onWord(part);
        }}
      >
        {part}
      </Link>
    );
  });
}
