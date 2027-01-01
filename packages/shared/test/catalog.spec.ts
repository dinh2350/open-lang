import { describe, expect, it } from 'vitest';
import {
  type CatalogLesson,
  lessonBriefSchema,
  lessonIdSchema,
  nextLesson,
  type PathOutline,
  recommendedPath,
  startSupport,
  TOPIC_TEST_PREFIX,
  topicTestOf,
} from '../src/index.ts';

const TOPIC = '0b0c7a52-6f0e-4a41-9f0c-0d4f3c1f2a01';

const lesson = (
  id: string,
  count: number,
  kind: CatalogLesson['kind'] = 'lesson',
): CatalogLesson => ({
  id,
  kind,
  topicId: TOPIC,
  support: 2,
  title: id,
  goal: 'Nói được.',
  isReviewed: true,
  sentences: Array.from({ length: count }, (_, index) => ({
    english: `${id} ${String(index)}.`,
    meaning: 'Nghĩa.',
  })),
  tasks: ['Một', 'Hai'],
  ...(kind === 'role_play' && {
    role: { character: 'a guest', scene: 'At a party.' },
  }),
});

const outline: PathOutline = {
  slug: 'work',
  title: 'Công việc',
  audience: 'Cho người đi làm.',
  kind: 'main',
  lessonCount: 4,
  topicCount: 2,
  stages: [1, 3].map((support, index) => ({
    id: `stage-${String(support)}`,
    title: 'Chặng',
    intro: 'Giới thiệu.',
    support: support as 1 | 3,
    topics: [
      {
        id: `topic-${String(index)}`,
        title: 'Chủ đề',
        lessons: ['a', 'b'].map((name) => ({
          id: `${name}${String(support)}`,
          kind: 'lesson' as const,
          title: name,
          goal: 'Nói được.',
          isReviewed: false,
          sentenceCount: 4,
        })),
      },
    ],
  })),
};

describe('topicTestOf', () => {
  const topic = { id: TOPIC, title: 'Xin lỗi' };

  it('has the sentences of the lessons once each, and none of the role play', () => {
    const twin = { ...lesson('b', 2), sentences: lesson('a', 1).sentences };
    const test = topicTestOf(topic, [
      lesson('a', 3),
      twin,
      lesson('c', 2, 'role_play'),
    ]);
    expect(test).toMatchObject({
      id: `${TOPIC_TEST_PREFIX}${TOPIC}`,
      kind: 'test',
      title: 'Kiểm tra: Xin lỗi',
      support: 2,
    });
    expect(test?.sentences.map(({ english }) => english)).toEqual([
      'a 0.',
      'a 1.',
      'a 2.',
    ]);
  });

  it('is not there for a topic without a lesson', () => {
    expect(topicTestOf(topic, [])).toBeUndefined();
    expect(topicTestOf(topic, [lesson('c', 3, 'role_play')])).toBeUndefined();
  });

  it('counts as reviewed only when every lesson is', () => {
    const unread = { ...lesson('b', 3), isReviewed: false };
    expect(topicTestOf(topic, [lesson('a', 3)])?.isReviewed).toBe(true);
    expect(topicTestOf(topic, [lesson('a', 3), unread])?.isReviewed).toBe(
      false,
    );
  });
});

describe('nextLesson', () => {
  it('starts at the first stage that is hard enough', () => {
    expect(nextLesson(outline, new Set(), 1)?.id).toBe('a1');
    expect(nextLesson(outline, new Set(), 2)?.id).toBe('a3');
  });

  it('goes on to what is left, then back to the easier stages', () => {
    expect(nextLesson(outline, new Set(['a3']), 2)?.id).toBe('b3');
    expect(nextLesson(outline, new Set(['a3', 'b3']), 2)?.id).toBe('a1');
  });

  it('starts from the first stage when none is hard enough', () => {
    expect(nextLesson(outline, new Set(), 4)?.id).toBe('a1');
  });

  it('has none once all are done', () => {
    const done = new Set(['a1', 'b1', 'a3', 'b3']);
    expect(nextLesson(outline, done, 1)).toBeUndefined();
  });
});

describe('where a User starts', () => {
  it.each([
    ['daily', 'none', 'foundation'],
    ['daily', 'chat', 'foundation'],
    ['work', 'none', 'foundation'],
    ['work', 'some', 'work'],
    ['work', 'chat', 'work'],
  ] as const)('%s and %s: %s', (goal, level, slug) => {
    expect(recommendedPath(goal, level)).toBe(slug);
  });

  it.each([
    [null, 1],
    ['none', 1],
    ['some', 2],
    ['chat', 3],
  ] as const)('says they speak %s: support %i', (selfLevel, support) => {
    expect(startSupport(null, selfLevel)).toBe(support);
  });

  it.each([
    [1, 1],
    [3, 2],
    [4, 3],
    [5, 4],
  ])('goes by a level check of %i first: support %i', (score, support) => {
    const level = { expression: score, vocabulary: score, grammar: score };
    expect(startSupport(level, 'none')).toBe(support);
  });
});

describe('lessonIdSchema', () => {
  it('takes a lesson, a topic test and nothing else', () => {
    expect(lessonIdSchema.safeParse(TOPIC).success).toBe(true);
    expect(lessonIdSchema.safeParse(`test-${TOPIC}`).success).toBe(true);
    expect(lessonIdSchema.safeParse('greetings').success).toBe(false);
  });
});

describe('lessonBriefSchema', () => {
  it('reads a lesson written for the User as an ordinary one', () => {
    const { title, goal, sentences, tasks } = lesson('mine', 3);
    expect(
      lessonBriefSchema.parse({ title, goal, sentences, tasks }),
    ).toMatchObject({ kind: 'lesson' });
  });
});
