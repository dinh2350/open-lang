import { describe, expect, it } from 'vitest';
import {
  isTopicTest,
  LESSONS,
  lessonById,
  CREDITS,
  learningPath,
  LESSON_SOURCES,
  lessonsOfPath,
  startStage,
} from '../src/index.ts';

const { stages } = learningPath('office');
const office = lessonsOfPath(learningPath('office'));
const taught = office.filter(({ role }) => role === undefined);
const idsOf = (topic: string) =>
  LESSONS.filter((lesson) => lesson.topic === topic).map(({ id }) => id);

describe('The office path', () => {
  it('has 24 topics in four stages, all of them with lessons', () => {
    expect(stages.map(({ topics }) => topics.length)).toEqual([6, 6, 6, 6]);
    const topics = stages.flatMap((stage) => stage.topics);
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
      expect(LESSON_SOURCES).toHaveProperty(source.id);
      expect(source.original !== undefined).toBe(source.origin === 'adapted');
      counts[source.origin] += 1;
    }

    expect(counts).toEqual({ quoted: 182, adapted: 10 });
  });

  it('has the topics of a stage in the order to learn them', () => {
    const inOrder = stages.flatMap(({ topics }) => topics.map(({ id }) => id));

    expect([...new Set(office.map(({ topic }) => topic))]).toEqual(inOrder);
  });

  it('credits each publisher once, with a link', () => {
    expect(CREDITS.map(({ url }) => new URL(url).protocol)).toEqual(
      CREDITS.map(() => 'https:'),
    );
    expect(new Set(CREDITS.map(({ name }) => name)).size).toBe(3);
  });

  it('tests a topic on each sentence once', () => {
    const topicTest = lessonById('test-greetings');

    expect(topicTest?.sentences).toHaveLength(8);
    expect(topicTest?.stage).toBe(1);
    expect(topicTest !== undefined && isTopicTest(topicTest)).toBe(true);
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
    const level = { expression, vocabulary, grammar };
    expect(startStage(learningPath('office'), level, null)).toBe(stage);
  });
});
