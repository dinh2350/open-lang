import type { ConversationSummary } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import { daysSinceLastLesson, streakOf } from '@/habit/streak';

/** A Conversation that began at this local time and lasted `seconds`. */
function lesson(
  day: number,
  { seconds = 200, hour = 9, minute = 0 } = {},
): ConversationSummary {
  return {
    roomName: `conversation-${String(day)}-${String(hour)}`,
    createdAt: new Date(2026, 11, day, hour, minute).toISOString(),
    durationSeconds: seconds,
    reportStatus: null,
    noteCount: 0,
  };
}

const TODAY = new Date(2026, 11, 28, 12);

describe('streakOf', () => {
  it('counts two days in a row as 2', () => {
    expect(streakOf([lesson(28), lesson(27)], TODAY)).toBe(2);
  });

  it('keeps a streak that ends yesterday: today is not over', () => {
    expect(streakOf([lesson(27), lesson(26)], TODAY)).toBe(2);
  });

  it('stops at a day without a lesson', () => {
    expect(streakOf([lesson(28), lesson(26)], TODAY)).toBe(1);
    expect(streakOf([lesson(26)], TODAY)).toBe(0);
  });

  it('counts a day once however many lessons it has', () => {
    expect(streakOf([lesson(28), lesson(28, { hour: 11 })], TODAY)).toBe(1);
  });

  it('does not count a lesson under three minutes, or one with no length', () => {
    expect(streakOf([lesson(28, { seconds: 179 })], TODAY)).toBe(0);
    expect(streakOf([{ ...lesson(28), durationSeconds: null }], TODAY)).toBe(0);
    expect(streakOf([lesson(28, { seconds: 180 })], TODAY)).toBe(1);
  });

  it('counts a lesson at 23:59 local time for that day', () => {
    const late = lesson(27, { hour: 23, minute: 59 });

    expect(streakOf([lesson(28, { hour: 0 }), late], TODAY)).toBe(2);
  });
});

describe('daysSinceLastLesson', () => {
  it('counts calendar days since the latest lesson that counts', () => {
    const lessons = [lesson(25), lesson(27, { seconds: 10 }), lesson(20)];

    expect(daysSinceLastLesson(lessons, TODAY)).toBe(3);
  });

  it('is null before the first lesson', () => {
    expect(daysSinceLastLesson([], TODAY)).toBeNull();
  });
});
