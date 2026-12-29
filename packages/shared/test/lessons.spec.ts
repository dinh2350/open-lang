import { describe, expect, it } from 'vitest';
import {
  LESSONS,
  LESSON_TOPICS,
  lessonById,
  lessonSchema,
  TOPIC_TESTS,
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

  it('has four lessons in each of the ten topics beside the learning paths', () => {
    expect(LESSON_TOPICS.map(({ id }) => id)).toEqual([
      'meetings',
      'work-chat',
      'small-talk',
      'email',
      'presentation',
      'interview',
      'customers',
      'feedback',
      'role-play',
      'ielts',
    ]);
    for (const { id } of LESSON_TOPICS) {
      expect(LESSONS.filter(({ topic }) => topic === id)).toHaveLength(4);
    }
  });

  it('gives every role play, and no other lesson, a part to play', () => {
    for (const lesson of LESSONS) {
      expect(lesson.role !== undefined).toBe(
        lesson.topic === 'role-play' || lesson.id.endsWith('-role-play'),
      );
    }
  });

  it('finds a lesson by its id, and nothing by another', () => {
    const first = LESSONS[0];

    expect(lessonById(first.id)).toBe(first);
    expect(lessonById('no-such-lesson')).toBeUndefined();
    expect(lessonById(undefined)).toBeUndefined();
  });

  it('has a test of each topic, over all its sentences', () => {
    const others = TOPIC_TESTS.filter(({ stage }) => stage === undefined);
    expect(others.map(({ topic }) => topic)).toEqual(
      LESSON_TOPICS.map(({ id }) => id).filter((id) => id !== 'role-play'),
    );
    for (const test of TOPIC_TESTS) {
      expect(test.sentences).toEqual(
        LESSONS.filter(
          ({ topic, role }) => topic === test.topic && role === undefined,
        ).flatMap(({ sentences }) => sentences),
      );
      expect(lessonById(test.id)).toBe(test);
    }
  });
});
