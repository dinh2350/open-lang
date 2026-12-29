import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  isTopicTest,
  LESSONS,
  lessonById,
  nextLesson,
  OFFICE_CREDITS,
  OFFICE_SOURCES,
  OFFICE_STAGES,
  suggestedStage,
  TOPIC_TESTS,
} from '../src/index.ts';

const office = LESSONS.filter(({ stage }) => stage !== undefined);
const taught = office.filter(({ role }) => role === undefined);
const idsOf = (topic: string) =>
  LESSONS.filter((lesson) => lesson.topic === topic).map(({ id }) => id);

describe('The office path', () => {
  it('has 24 topics in four stages, all of them with lessons', () => {
    expect(OFFICE_STAGES.map(({ topics }) => topics.length)).toEqual([
      6, 6, 6, 6,
    ]);
    const topics = OFFICE_STAGES.flatMap((stage) => [...stage.topics]);
    expect(topics.filter(({ id }) => idsOf(id).length !== 3)).toEqual([]);
  });

  it('gives each topic two lessons, then a role play of their sentences', () => {
    expect(office).toHaveLength(72);
    for (const topic of new Set(office.map((lesson) => lesson.topic))) {
      const [one, two, rolePlay, ...rest] = office.filter(
        (lesson) => lesson.topic === topic,
      );
      expect(rest).toEqual([]);
      expect([one.role, two.role]).toEqual([undefined, undefined]);
      expect(rolePlay.role).toBeDefined();
      expect(rolePlay.sentences).toEqual([...one.sentences, ...two.sentences]);
    }
  });

  it('names a known source for every sentence, and the original of an adapted one', () => {
    const sentences = taught.flatMap((lesson) => lesson.sentences);
    const counts = { quoted: 0, adapted: 0 };
    for (const { source } of sentences) {
      if (source === undefined) throw new Error('A sentence has no source.');
      expect(OFFICE_SOURCES).toHaveProperty(source.id);
      expect(source.original !== undefined).toBe(source.origin === 'adapted');
      counts[source.origin] += 1;
    }

    expect(counts).toEqual({ quoted: 182, adapted: 10 });
  });

  it('has the topics of a stage in the order to learn them', () => {
    const inOrder = OFFICE_STAGES.flatMap(({ topics }) =>
      topics.map(({ id }) => id),
    );

    expect([...new Set(office.map(({ topic }) => topic))]).toEqual(inOrder);
  });

  it('teaches no sentence twice', () => {
    const english = taught.flatMap(({ sentences }) =>
      sentences.map((sentence) => sentence.english),
    );

    expect(
      english.filter((text, index) => english.indexOf(text) !== index),
    ).toEqual([]);
  });

  it('credits each publisher once, with a link', () => {
    expect(OFFICE_CREDITS.map(({ url }) => new URL(url).protocol)).toEqual(
      OFFICE_CREDITS.map(() => 'https:'),
    );
    expect(new Set(OFFICE_CREDITS.map(({ name }) => name)).size).toBe(3);
  });

  it('tests a topic on each sentence once', () => {
    const topicTest = lessonById('test-greetings');

    expect(topicTest?.sentences).toHaveLength(8);
    expect(topicTest?.stage).toBe(1);
    expect(TOPIC_TESTS.filter(({ stage }) => stage !== undefined)).toHaveLength(
      24,
    );
    expect(topicTest !== undefined && isTopicTest(topicTest)).toBe(true);
  });
});

/** Every word form of a list; its notes start with ##. */
function formsOf(file: string): string[] {
  return readFileSync(new URL(`word-lists/${file}`, import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => !line.includes('##'))
    .flatMap((line) => line.split(','))
    .map((form) => form.trim().toLowerCase());
}

describe('The words of the office path', () => {
  it('are common in general or business English, but for seven', () => {
    const known = new Set([
      ...formsOf('ngsl.csv'),
      ...formsOf('bsl.csv'),
      // The lists leave out days, small numbers, set replies and names.
      ...['i', 'a', 'monday', 'thursday', 'friday', 'sorry', 'please'],
      ...['two', 'three', 'five', 'seven', 'thanks', 'smith'],
      ...["can't", "won't"],
    ]);
    const words = taught
      .flatMap(({ sentences }) => sentences)
      .flatMap(({ english }) => english.toLowerCase().match(/[a-z']+/g) ?? []);

    const unknown = words.filter(
      (word) =>
        !known.has(word) &&
        !known.has(word.replace(/'(?:s|m|re|ve|ll|d)$/, '')) &&
        !known.has(word.replace(/n't$/, '')),
    );

    expect([...new Set(unknown)].sort((a, b) => a.localeCompare(b))).toEqual([
      'anna',
      'anytime',
      'caty',
      'interrupt',
      'password',
      'reschedule',
      'scissors',
    ]);
  });
});

describe('The stage a level check suggests', () => {
  it.each([
    [1, 1, 1, 1],
    [2, 2, 3, 1],
    [2, 3, 3, 2],
    [3, 3, 4, 2],
    [3, 4, 4, 3],
    [4, 4, 5, 3],
    [4, 5, 5, 4],
    [5, 5, 5, 4],
  ])('for %d, %d, %d is %d', (expression, vocabulary, grammar, stage) => {
    expect(suggestedStage({ expression, vocabulary, grammar })).toBe(stage);
  });

  it('is the first without a level check', () => {
    expect(suggestedStage(null)).toBe(1);
  });
});

describe('The next lesson', () => {
  it('is the first of the stage to start from', () => {
    expect(nextLesson(new Set(), 1)?.id).toBe('greetings-first-meeting');
    expect(nextLesson(new Set(), 3)?.id).toBe('joining-meetings-speak-up');
  });

  it('is the first one not done, skipping those done out of order', () => {
    const done = new Set(['greetings-first-meeting', 'my-job-ask']);

    expect(nextLesson(done, 1)?.id).toBe('greetings-first-day');
  });

  it('goes back to the stages before once the later ones are done', () => {
    const later = office.filter(({ stage }) => (stage ?? 0) >= 2);

    expect(nextLesson(new Set(later.map(({ id }) => id)), 2)?.id).toBe(
      'greetings-first-meeting',
    );
  });

  it('is none once all are done', () => {
    expect(nextLesson(new Set(office.map(({ id }) => id)), 2)).toBeUndefined();
  });
});
