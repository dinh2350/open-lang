import { describe, expect, it } from 'vitest';
import {
  checkDictation,
  dictationOf,
  DICTATION_SENTENCES,
} from '@/lessons/dictation';
import { clearVoices } from '@/speech/speak';

const missed = (english: string, typed: string) =>
  checkDictation(english, typed)
    .filter(({ isHeard }) => !isHeard)
    .map(({ word }) => word);

const sentence = (english: string) => ({ english, meaning: 'nghĩa' });

describe('The sentences of a dictation', () => {
  it('are eight different ones, in another order each time', () => {
    const all = Array.from({ length: 20 }, (_, index) =>
      sentence(`This is sentence ${'x'.repeat(index + 1)}.`),
    );

    const sentences = dictationOf(all, Math.random);

    expect(sentences).toHaveLength(DICTATION_SENTENCES);
    expect(new Set(sentences).size).toBe(DICTATION_SENTENCES);
    expect(all).toEqual(expect.arrayContaining(sentences));
    expect(dictationOf(all, () => 0)).not.toEqual(dictationOf(all, () => 0.9));
  });

  it('have no figures, which can be written in two ways, and are not too short', () => {
    const fine = sentence('See you at nine.');

    expect(
      dictationOf(
        [sentence('See you at 9 tomorrow.'), sentence('Good morning.'), fine],
        Math.random,
      ),
    ).toEqual([fine]);
  });
});

describe('Checking a dictation', () => {
  it('marks the words that were not heard', () => {
    expect(missed('Where are you from?', 'where you from')).toEqual(['are']);
  });

  it('asks for no spelling of a name', () => {
    expect(missed("Hi there! I'm Anna.", 'hi there im ana')).toEqual([]);
    expect(missed('Please call me Caty.', 'please call me')).toEqual([]);
  });

  it('asks for the first word of a sentence, and for I', () => {
    expect(missed('Hello! Nice day. Am I late?', 'day late')).toEqual([
      'Hello!',
      'Nice',
      'Am',
      'I',
    ]);
  });
});

describe('The voices to read English with', () => {
  it('are the clear English ones, not the joke voices of a Mac', () => {
    const voices = [
      { name: 'Bells', lang: 'en-US' },
      { name: 'Samantha', lang: 'en-US' },
      { name: 'Linh', lang: 'vi-VN' },
      { name: 'Google UK English Female', lang: 'en-GB' },
      { name: 'Google français', lang: 'fr-FR' },
    ];

    expect(clearVoices(voices).map(({ name }) => name)).toEqual([
      'Samantha',
      'Google UK English Female',
    ]);
  });
});
