import type { Progress } from '@open-lang/shared';

export interface Week {
  /** The Monday it starts on, as `day/month`. */
  readonly label: string;
  readonly lessons: number;
  /** Minutes, rounded, that the User spoke, of the lessons that could be measured. */
  readonly minutes: number;
}

/** The Monday, at midnight on this device, of the week `date` is in. */
function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/** The lessons week by week, the latest week first. */
export function weeksOf(lessons: Progress['lessons']): Week[] {
  const weeks = new Map<number, { lessons: number; seconds: number }>();
  for (const { at, spokenSeconds } of lessons) {
    const start = mondayOf(new Date(at)).getTime();
    const week = weeks.get(start) ?? { lessons: 0, seconds: 0 };
    weeks.set(start, {
      lessons: week.lessons + 1,
      seconds: week.seconds + (spokenSeconds ?? 0),
    });
  }
  return [...weeks]
    .sort(([a], [b]) => b - a)
    .map(([start, { lessons: count, seconds }]) => {
      const monday = new Date(start);
      return {
        label: `${String(monday.getDate())}/${String(monday.getMonth() + 1)}`,
        lessons: count,
        minutes: Math.round(seconds / 60),
      };
    });
}
