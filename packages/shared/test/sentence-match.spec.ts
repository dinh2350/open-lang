import { describe, expect, it } from 'vitest';
import { heardWords, saysSentence } from '../src/index.ts';

const missed = (sentence: string, typed: string) =>
  heardWords(sentence, typed)
    .filter(({ isHeard }) => !isHeard)
    .map(({ word }) => word);

describe('heardWords', () => {
  it('finds the words left out, whatever the case and punctuation', () => {
    expect(missed('I finished the report.', 'i finished report')).toEqual([
      'the',
    ]);
    expect(missed('I finished the report.', 'I FINISHED, the report')).toEqual(
      [],
    );
  });

  it('keeps every word of the sentence as it is written', () => {
    expect(heardWords("It's late.", '')).toEqual([
      { word: "It's", isHeard: false },
      { word: 'late.', isHeard: false },
    ]);
  });

  it('counts a word heard wrong as missed, and goes on after it', () => {
    expect(missed('She works in my team.', 'she work in my team')).toEqual([
      'works',
    ]);
  });

  it.each([
    ["I'm on it.", 'I am on it'],
    ["I can't come.", 'I cannot come'],
    ["We won't, we don't.", 'we will not we do not'],
    ["They’re here; he'll call.", "they are here he'll call"],
    ["It's a follow-up.", 'it is a follow up'],
  ])('takes %s written another way', (sentence, typed) => {
    expect(missed(sentence, typed)).toEqual([]);
  });
});

describe('saysSentence', () => {
  it('finds the sentence in a longer turn', () => {
    expect(
      saysSentence(
        'Um, okay, so could you say that again please, thank you',
        'Could you say that again?',
      ),
    ).toBe(true);
  });

  it('forgives a word or two of a longer sentence, such as a name', () => {
    expect(
      saysSentence('My name is Lan and I work here', 'My name is Anna.'),
    ).toBe(true);
  });

  it('wants all of a very short one', () => {
    expect(saysSentence('Thank him', 'Thank you.')).toBe(false);
    expect(saysSentence('oh thank you', 'Thank you.')).toBe(true);
  });

  it('is not made up of words scattered over a long turn', () => {
    expect(
      saysSentence(
        'could we go there with all of our friends and then you know I would say it was something like that but never again',
        'Could you say that again?',
      ),
    ).toBe(false);
  });

  it('finds nothing in an empty turn or an empty sentence', () => {
    expect(saysSentence('', 'Thank you.')).toBe(false);
    expect(saysSentence('Thank you.', '...')).toBe(false);
  });
});
