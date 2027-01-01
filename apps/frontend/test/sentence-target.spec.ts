import { describe, expect, it } from 'vitest';
import json from '@/generated/word-sounds.json?raw';
import { sentenceTarget, type WordSounds } from '@/speech/sentence-target';

const sounds = JSON.parse(json) as WordSounds;

describe('The sounds a sentence should have', () => {
  it('are those of its words, in order, each where it stands', () => {
    const target = sentenceTarget("I'm here, at the office!", sounds);

    expect(target).toMatchObject({
      format: 'pronunciada-target',
      text: "I'm here, at the office!",
      words: [
        { text: "I'm", char_span: [0, 3] },
        { text: 'here', char_span: [4, 8] },
        { text: 'at', char_span: [10, 12] },
        { text: 'the', char_span: [13, 16] },
        { text: 'office', char_span: [17, 23] },
      ],
    });
  });

  it('keep the other ways a sound may be said', () => {
    const target = sentenceTarget('cup', {
      cup: [
        [
          1,
          [
            ['k', 0, []],
            ['ə', 1, [['ʌ', -1.3863]]],
            ['p', 0, []],
          ],
        ],
      ],
    });

    expect(target).toMatchObject({
      words: [
        {
          syllables: [
            {
              stress: 1,
              phones: [
                { ipa: 'k', nucleus: false },
                { ipa: 'ə', nucleus: true, alts: [['ʌ', -1.3863]] },
                { ipa: 'p', nucleus: false },
              ],
            },
          ],
        },
      ],
    });
  });

  it('are not known with a word that has none, or the name of a method', () => {
    expect(sentenceTarget('I saw a zzyzx.', sounds)).toBeUndefined();
    expect(sentenceTarget('constructor', sounds)).toBeUndefined();
  });
});
