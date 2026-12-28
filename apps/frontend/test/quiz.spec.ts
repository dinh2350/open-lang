import type { LearnerItemView } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import { buildQuiz } from '@/lessons/quiz';

const item = (english: string, meaning = `Nghĩa ${english}`) =>
  ({
    english,
    meaning,
    group: 'learning',
    dueAt: '2026-12-28T00:00:00.000Z',
  }) satisfies LearnerItemView;

/** Numbers from 0 to 1 that repeat, so a quiz comes out the same each run. */
function numbers(): () => number {
  let step = 0;
  return () => {
    step = (step + 7) % 10;
    return step / 10;
  };
}

const items = ['one', 'two', 'three', 'four', 'five'].map((english) =>
  item(english),
);

describe('buildQuiz', () => {
  it('asks each item with four different meanings, the right one among them', () => {
    const quiz = buildQuiz(items, numbers());

    expect(new Set(quiz.map(({ prompt }) => prompt))).toEqual(
      new Set(items.map(({ english }) => english)),
    );
    expect(quiz).toHaveLength(items.length);
    for (const { prompt, choices, answer } of quiz) {
      expect(new Set(choices).size).toBe(4);
      expect(choices[answer]).toBe(`Nghĩa ${prompt}`);
    }
  });

  it('does not always put the right meaning in the same place', () => {
    const places = new Set(
      buildQuiz(items, numbers()).map(({ answer }) => answer),
    );

    expect(places.size).toBeGreaterThan(1);
  });

  it('makes no quiz without four different meanings', () => {
    expect(buildQuiz(items.slice(0, 3), numbers())).toEqual([]);
    expect(
      buildQuiz(
        ['a', 'b', 'c', 'd'].map((english) => item(english, 'giống nhau')),
        numbers(),
      ),
    ).toEqual([]);
  });
});
