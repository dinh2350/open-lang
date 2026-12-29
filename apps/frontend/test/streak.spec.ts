import type { ConversationSummary } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import { daysSinceLastLesson, streakOf, weekOf, xpOf } from '@/habit/streak';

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

  it('stops at two days in a row without a lesson', () => {
    expect(streakOf([lesson(28), lesson(25)], TODAY)).toBe(1);
    expect(streakOf([lesson(25)], TODAY)).toBe(0);
  });

  it('forgives one missed day, which is not counted', () => {
    expect(streakOf([lesson(28), lesson(26), lesson(25)], TODAY)).toBe(3);
    expect(streakOf([lesson(26)], TODAY)).toBe(1);
  });

  it('forgives only one day in any seven', () => {
    // Missed: 26 and 23.
    const near = [28, 27, 25, 24, 22].map((day) => lesson(day));
    // Missed: 26 and 18.
    const far = [28, 27, 25, 24, 23, 22, 21, 20, 19, 17].map((day) =>
      lesson(day),
    );

    expect(streakOf(near, TODAY)).toBe(4);
    expect(streakOf(far, TODAY)).toBe(10);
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

describe('xpOf', () => {
  it('gives ten points a lesson and one a whole minute', () => {
    expect(
      xpOf([lesson(28, { seconds: 200 }), lesson(27, { seconds: 600 })]),
    ).toBe(33);
  });

  it('gives nothing for a try under three minutes', () => {
    expect(xpOf([lesson(28, { seconds: 179 })])).toBe(0);
  });
});

describe('weekOf', () => {
  it('gives the days of this week from Monday, with those that had a lesson', () => {
    // TODAY is a Monday; the 27th was the Sunday before it.
    expect(weekOf([lesson(28), lesson(27)], TODAY)).toEqual([
      { label: 'T2', isStudied: true, isToday: true },
      { label: 'T3', isStudied: false, isToday: false },
      { label: 'T4', isStudied: false, isToday: false },
      { label: 'T5', isStudied: false, isToday: false },
      { label: 'T6', isStudied: false, isToday: false },
      { label: 'T7', isStudied: false, isToday: false },
      { label: 'CN', isStudied: false, isToday: false },
    ]);
  });

  it('counts Sunday as the last day of the week', () => {
    const week = weekOf([lesson(21)], new Date(2026, 11, 27, 12));

    expect(week.map(({ isToday }) => isToday).indexOf(true)).toBe(6);
    expect(week[0]?.isStudied).toBe(true);
  });
});
