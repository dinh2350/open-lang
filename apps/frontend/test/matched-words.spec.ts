import { describe, expect, it } from 'vitest';
import { matchedWords } from '@/conversation/matched-words';

describe('matchedWords', () => {
  it('counts the leading words of the sentence that were said', () => {
    expect(matchedWords('Could you help me?', 'could you help')).toBe(3);
  });

  it('lights a word only in its turn', () => {
    expect(matchedWords('man bites dog', 'dog bites man')).toBe(1);
  });

  it('goes on past words said in between, and ignores case and marks', () => {
    expect(
      matchedWords("I don't know, sorry.", "Um, I DON'T really know... sorry"),
    ).toBe(4);
  });

  it('is nothing for nothing said', () => {
    expect(matchedWords('Hello there', '')).toBe(0);
  });
});
