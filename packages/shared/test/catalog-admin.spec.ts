import { describe, expect, it } from 'vitest';
import {
  importFileSchema,
  importProblems,
  lessonDraftSchema,
} from '../src/index.ts';

const draft = {
  kind: 'lesson',
  title: 'Báo trễ việc',
  goal: 'Báo trễ và hẹn lại.',
  sentences: ['One.', 'Two.', 'Three.'].map((english) => ({
    english,
    meaning: 'Nghĩa.',
  })),
  tasks: ['Một', 'Hai'],
};

const file = (lessons: readonly object[], topicKey = 'business-1-32') => ({
  path: {
    slug: 'work',
    title: 'Công việc',
    audience: 'Cho người đi làm.',
    kind: 'main',
  },
  stages: [
    {
      key: 'business-1-03',
      title: 'Xử lý sự cố',
      intro: 'Báo và xin lỗi.',
      support: 2,
      topics: [
        { key: topicKey, title: 'Xin lỗi', reference: 'unit 32', lessons },
      ],
    },
  ],
});

describe('lessonDraftSchema', () => {
  it('takes a lesson of three to eight sentences', () => {
    expect(lessonDraftSchema.safeParse(draft).success).toBe(true);
    for (const count of [2, 9]) {
      const sentences = Array.from({ length: count }, (_, index) => ({
        english: `Number ${String(index)}.`,
        meaning: 'Nghĩa.',
      }));
      expect(lessonDraftSchema.safeParse({ ...draft, sentences }).success).toBe(
        false,
      );
    }
  });

  it('has who the tutor plays for a role play, and only then', () => {
    const role = { character: 'a guest', scene: 'At a party.' };
    const rolePlay = { ...draft, kind: 'role_play' };
    expect(lessonDraftSchema.safeParse({ ...rolePlay, role }).success).toBe(
      true,
    );
    expect(lessonDraftSchema.safeParse(rolePlay).success).toBe(false);
    expect(lessonDraftSchema.safeParse({ ...draft, role }).success).toBe(false);
  });

  it('refuses the same sentence twice: progress goes by its words', () => {
    const sentences = [...draft.sentences, draft.sentences[0]];
    expect(lessonDraftSchema.safeParse({ ...draft, sentences }).success).toBe(
      false,
    );
  });

  it('refuses a line break, which would reach the tutor as a line of its own', () => {
    expect(
      lessonDraftSchema.safeParse({ ...draft, title: 'Một\nHai' }).success,
    ).toBe(false);
  });
});

describe('importFileSchema', () => {
  it('reads a file, and drops what it says of its state', () => {
    const lesson = {
      ...draft,
      key: 'a',
      status: 'published',
      isReviewed: true,
    };
    const parsed = importFileSchema.parse(file([lesson]));
    expect(parsed.stages[0].topics[0].lessons[0]).toEqual({
      ...draft,
      key: 'a',
    });
  });

  it('refuses a key that is there twice', () => {
    const twice = [
      { ...draft, key: 'a' },
      { ...draft, key: 'a' },
    ];
    expect(importFileSchema.safeParse(file(twice)).success).toBe(false);
  });

  it('names the lesson and the field that is wrong', () => {
    const wrong = file([
      { ...draft, key: 'a' },
      { ...draft, key: 'business-1-32-b', goal: '' },
    ]);
    const result = importFileSchema.safeParse(wrong);
    expect(importProblems(wrong, result.error)).toEqual([
      expect.stringMatching(/^business-1-32-b, goal: /),
    ]);
  });

  it('says so when it is no import file at all', () => {
    for (const other of [null, 'text', {}]) {
      const { error } = importFileSchema.safeParse(other);
      expect(importProblems(other, error).length).toBeGreaterThan(0);
    }
  });
});
