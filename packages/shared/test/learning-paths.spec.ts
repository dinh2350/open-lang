import { describe, expect, it } from 'vitest';
import {
  CREDITS,
  LEARNING_PATHS,
  learningPath,
  LESSON_SOURCES,
  type Lesson,
  lessonsOfPath,
  nextLesson,
  recommendedPath,
  startStage,
} from '../src/index.ts';

const beginner = learningPath('beginner');
const office = learningPath('office');
const confident = learningPath('confident');
const topicsOf = ({ stages }: typeof beginner) =>
  stages.flatMap(({ topics }) => topics);
const taughtIn = (path: typeof beginner) =>
  lessonsOfPath(path).filter(({ role }) => role === undefined);
const idsOf = (lessons: readonly Lesson[]) => lessons.map(({ id }) => id);
const level = (score: number) => ({
  expression: score,
  vocabulary: score,
  grammar: score,
});

describe('The learning paths', () => {
  it('are for beginners, for the office and for confident talk', () => {
    expect(LEARNING_PATHS.map(({ id }) => id)).toEqual([
      'beginner',
      'office',
      'confident',
    ]);
  });

  it('teach beginners 20 topics in four stages', () => {
    expect(beginner.stages.map(({ topics }) => topics.length)).toEqual([
      5, 5, 5, 5,
    ]);
    expect(lessonsOfPath(beginner)).toHaveLength(60);
  });

  it('teach 16 topics in four stages to talk with confidence', () => {
    expect(confident.stages.map(({ topics }) => topics.length)).toEqual([
      4, 4, 4, 4,
    ]);
    expect(lessonsOfPath(confident)).toHaveLength(48);
  });

  it('teach nothing of the other paths again to talk with confidence', () => {
    const english = (path: typeof beginner) =>
      taughtIn(path).flatMap(({ sentences }) =>
        sentences.map((sentence) => sentence.english),
      );
    const taught = new Set([...english(beginner), ...english(office)]);

    expect(english(confident).filter((line) => taught.has(line))).toEqual([]);
  });

  it.each(LEARNING_PATHS)(
    'give each topic of $id two lessons, then a role play of their sentences',
    (path) => {
      for (const { id } of topicsOf(path)) {
        const [one, two, rolePlay, ...rest] = lessonsOfPath(path).filter(
          ({ topic }) => topic === id,
        );
        expect(rest).toEqual([]);
        expect([one.role, two.role]).toEqual([undefined, undefined]);
        expect(rolePlay.role).toBeDefined();
        expect(rolePlay.sentences).toEqual([
          ...one.sentences,
          ...two.sentences,
        ]);
      }
    },
  );

  it.each(LEARNING_PATHS)('teach no sentence of $id twice', (path) => {
    const english = taughtIn(path).flatMap(({ sentences }) =>
      sentences.map((sentence) => sentence.english),
    );

    expect(new Set(english).size).toBe(english.length);
  });

  it.each([
    [beginner, { quoted: 155, adapted: 5 }],
    [confident, { quoted: 128, adapted: 0 }],
  ])('name a known source for every sentence of $id', (path, expected) => {
    const counts = { quoted: 0, adapted: 0 };
    for (const { source } of taughtIn(path).flatMap(
      ({ sentences }) => sentences,
    )) {
      if (source === undefined) throw new Error('A sentence has no source.');
      expect(LESSON_SOURCES).toHaveProperty(source.id);
      expect(source.original !== undefined).toBe(source.origin === 'adapted');
      counts[source.origin] += 1;
    }

    expect(counts).toEqual(expected);
  });

  it('take every sentence from a publisher they credit', () => {
    const credited = new Set(CREDITS.map(({ url }) => new URL(url).host));

    for (const { url } of Object.values(LESSON_SOURCES)) {
      expect(credited).toContain(new URL(url).host);
    }
  });

  it('share the lessons of the topics both have', () => {
    const inBoth = idsOf(lessonsOfPath(beginner)).filter((id) =>
      idsOf(lessonsOfPath(office)).includes(id),
    );

    expect(inBoth).toHaveLength(6);
    expect(inBoth).toContain('greetings-first-meeting');
  });

  it('speak all Vietnamese in the first half for beginners, less after', () => {
    const own = lessonsOfPath(beginner).filter(
      ({ topic }) => !topicsOf(office).some(({ id }) => id === topic),
    );
    const stageOf = (id: string) => own.find((lesson) => lesson.id === id);

    expect(new Set(own.map(({ stage }) => stage))).toEqual(new Set([1, 2]));
    expect(stageOf('weather-ask')?.stage).toBe(1);
    expect(stageOf('directions-where')?.stage).toBe(2);
  });
});

describe('The tutor on the path to talk with confidence', () => {
  it('speaks mostly English, then hardly any Vietnamese', () => {
    const [first, second, third, fourth] = confident.stages.map(
      ({ topics }) =>
        lessonsOfPath(confident).find(({ topic }) => topic === topics[0].id)
          ?.stage,
    );

    expect([first, second, third, fourth]).toEqual([3, 3, 4, 4]);
  });
});

describe('The path suggested', () => {
  it.each([
    ['daily', 'none', 'beginner', 1],
    ['daily', 'some', 'beginner', 2],
    ['daily', 'chat', 'confident', 1],
    ['work', 'none', 'beginner', 1],
    ['work', 'some', 'office', 1],
    ['work', 'chat', 'office', 2],
  ] as const)('to learn for %s, speaking %s, is %s', (goal, self, id, from) => {
    expect(recommendedPath(goal, self)).toBe(id);
    expect(startStage(learningPath(id), null, self)).toBe(from);
  });
});

describe('The stage to start from', () => {
  it('is the first when nothing is known', () => {
    expect(startStage(beginner, null, null)).toBe(1);
    expect(startStage(office, null, null)).toBe(1);
  });

  it('goes by the level check over what the User said', () => {
    expect(startStage(beginner, level(3), 'none')).toBe(2);
    expect(startStage(office, level(4), 'none')).toBe(3);
  });
});

describe('The next lesson', () => {
  it('is the first of the stage to start from', () => {
    expect(nextLesson(beginner, new Set(), 1)?.id).toBe(
      'greetings-first-meeting',
    );
    expect(nextLesson(beginner, new Set(), 3)?.id).toBe('directions-where');
    expect(nextLesson(office, new Set(), 3)?.id).toBe(
      'joining-meetings-speak-up',
    );
  });

  it('skips a lesson done in another path', () => {
    const done = new Set(idsOf(lessonsOfPath(office)));

    expect(nextLesson(beginner, done, 1)?.id).toBe('spell-name');
  });

  it('goes back to the stages before once the later ones are done', () => {
    const later = new Set(idsOf(lessonsOfPath(beginner).slice(15)));

    expect(nextLesson(beginner, later, 2)?.id).toBe('greetings-first-meeting');
  });

  it('is none once all are done', () => {
    const all = new Set(idsOf(lessonsOfPath(beginner)));

    expect(nextLesson(beginner, all, 2)).toBeUndefined();
  });
});
