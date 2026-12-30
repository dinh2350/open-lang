import { describe, expect, it } from 'vitest';
import { chooseWords } from '@/speech/words-to-hear-again';

const UNCLEAR = { isClear: false, words: [] };

const heard = (...probs: number[]) =>
  probs.map((prob, index) => ({
    text: `word${String(index)}`,
    prob,
    omitted: prob === 0,
  }));

describe('chooseWords', () => {
  it('leaves out a word at 0.5', () => {
    expect(chooseWords(heard(0.5, 0.49)).words).toEqual(['word1']);
  });

  it('gives the three lowest, in the order of the sentence', () => {
    expect(chooseWords(heard(0.4, 0.1, 0.9, 0.3, 0.2)).words).toEqual([
      'word1',
      'word3',
      'word4',
    ]);
  });

  it('gives a word once', () => {
    const [word] = heard(0.2);
    expect(chooseWords([word, { ...word, text: 'Word0' }]).words).toEqual([
      'word0',
    ]);
  });

  it('includes a word that was left out', () => {
    expect(chooseWords(heard(0.9, 0, 0.9)).words).toEqual(['word1']);
  });

  it('is unclear when more than half were not heard', () => {
    expect(chooseWords(heard(0, 0, 0.9))).toEqual(UNCLEAR);
    expect(chooseWords([])).toEqual(UNCLEAR);
  });
});
