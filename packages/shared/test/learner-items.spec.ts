import { describe, expect, it } from 'vitest';
import {
  conversationStatsSchema,
  learnerItemListSchema,
} from '../src/index.ts';

describe('The lesson stats contract', () => {
  it('takes a turn count and a spoken time that may be unknown', () => {
    expect(
      conversationStatsSchema.parse({ userTurns: 2, spokenSeconds: null }),
    ).toEqual({ userTurns: 2, spokenSeconds: null });
  });

  it('refuses a negative turn count', () => {
    expect(
      conversationStatsSchema.safeParse({ userTurns: -1, spokenSeconds: 0 })
        .success,
    ).toBe(false);
  });
});

describe('The learner item list contract', () => {
  const item = {
    english: 'deadline',
    meaning: 'hạn chót',
    group: 'due',
    dueAt: '2026-12-27T00:00:00.000Z',
  };

  it('takes an item in one of the three groups', () => {
    expect(learnerItemListSchema.parse({ items: [item] })).toEqual({
      items: [item],
    });
  });

  it('refuses another group', () => {
    expect(
      learnerItemListSchema.safeParse({ items: [{ ...item, group: 'new' }] })
        .success,
    ).toBe(false);
  });
});
