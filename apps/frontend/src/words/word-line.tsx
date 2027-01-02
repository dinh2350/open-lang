import { PART_OF_SPEECH_NAMES, type Word } from '@open-lang/shared';
import './words.css';

/** A word as a dictionary has it: how it is said, what it is and an example. */
export function WordLine({
  word: { english, ipa, partOfSpeech, meaning, example },
}: {
  readonly word: Omit<Word, 'id'>;
}) {
  return (
    <div className="word-line">
      <p>
        <strong lang="en">{english}</strong>{' '}
        {ipa !== undefined && (
          // Read letter by letter it says nothing, and the word itself is there.
          <span aria-hidden className="word-about">{`/${ipa}/ `}</span>
        )}
        <span className="word-about">{PART_OF_SPEECH_NAMES[partOfSpeech]}</span>
      </p>
      <p>{meaning}</p>
      {example !== undefined && (
        <p className="word-example">
          <span lang="en">{example.english}</span>
          <span className="word-about">{example.meaning}</span>
        </p>
      )}
    </div>
  );
}
