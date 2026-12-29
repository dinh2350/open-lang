import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  learningPath,
  type LearningPathId,
  lessonsOfPath,
} from '../src/index.ts';

/** Every word form of a list; its notes start with ##. */
function formsOf(file: string): string[] {
  return readFileSync(new URL(`word-lists/${file}`, import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => !line.includes('##'))
    .flatMap((line) => line.split(','))
    .map((form) => form.trim().toLowerCase());
}

const known = new Set([
  ...formsOf('ngsl.csv'),
  ...formsOf('bsl.csv'),
  // The lists leave out days, small numbers, set replies and names.
  ...['i', 'a', 'monday', 'wednesday', 'thursday', 'friday', 'sunday'],
  ...['two', 'three', 'five', 'seven', 'thanks', 'sorry', 'please', 'smith'],
  ...["can't", "won't"],
]);

/** The words of the path that are in neither list. */
function rareWordsOf(id: LearningPathId): string[] {
  const rare = lessonsOfPath(learningPath(id))
    .flatMap(({ sentences }) => sentences)
    .flatMap(({ english }) => english.toLowerCase().match(/[a-z']+/g) ?? [])
    .filter(
      (word) =>
        !known.has(word) &&
        !known.has(word.replace(/'(?:s|m|re|ve|ll|d)$/, '')) &&
        !known.has(word.replace(/n't$/, '')),
    );
  return [...new Set(rare)].sort((a, b) => a.localeCompare(b));
}

describe('The words of the paths', () => {
  it('are common for the office, but for seven', () => {
    expect(rareWordsOf('office')).toEqual([
      'anna',
      'anytime',
      'caty',
      'interrupt',
      'password',
      'reschedule',
      'scissors',
    ]);
  });

  it('are common for beginners, but for names and everyday things', () => {
    expect(rareWordsOf('beginner')).toEqual([
      'anna',
      'c',
      'canyon',
      'caty',
      'errands',
      'france',
      'gym',
      'homesick',
      'jeans',
      'jog',
      'john',
      'karaoke',
      'lounge',
      'mailroom',
      'marsha',
      'n',
      'sabrina',
      'shrimp',
      'snowy',
      'soccer',
      'sore',
      'sunny',
      'sushi',
      'washington',
      'windy',
      'zoos',
    ]);
  });

  it('are common to talk with confidence, but for names and a few more', () => {
    expect(rareWordsOf('confident')).toEqual([
      'anna',
      'bangkok',
      'barbecue',
      'canada',
      'chef',
      'condolences',
      'dependable',
      'gossip',
      'heartfelt',
      'lash',
      'lonely',
      'ooh',
      'pete',
      'sam',
      'saturday',
      'scary',
      'shy',
      'superhero',
      'sushi',
      'sushimaster',
      'texas',
      'tom',
      'trainer',
      'wow',
      'yelling',
    ]);
  });
});
