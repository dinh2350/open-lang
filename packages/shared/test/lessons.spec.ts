import { describe, expect, it } from 'vitest';
import {
  LESSONS,
  LESSON_TOPICS,
  lessonById,
  lessonSchema,
} from '../src/lessons.ts';

describe('The lesson catalog', () => {
  it('holds only lessons of the right shape', () => {
    for (const lesson of LESSONS) {
      expect(lessonSchema.safeParse(lesson).error).toBeUndefined();
    }
  });

  it('gives each lesson an id of its own', () => {
    const ids = LESSONS.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has four lessons in each of its three topics', () => {
    expect(LESSON_TOPICS.map(({ id }) => id)).toEqual([
      'meetings',
      'work-chat',
      'small-talk',
    ]);
    for (const { id } of LESSON_TOPICS) {
      expect(LESSONS.filter(({ topic }) => topic === id)).toHaveLength(4);
    }
  });

  it('finds a lesson by its id, and nothing by another', () => {
    const first = LESSONS[0];

    expect(lessonById(first.id)).toBe(first);
    expect(lessonById('no-such-lesson')).toBeUndefined();
    expect(lessonById(undefined)).toBeUndefined();
  });
});
