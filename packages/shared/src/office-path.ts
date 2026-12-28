import type { Level } from './conversation-report.ts';
import { type Lesson, LESSONS } from './lessons.ts';
import type { Stage } from './office-stages.ts';

/**
 * The stage to start from after a level check, by the mean of its scores; the
 * first without one. The bounds are ours: the scores are not measured against
 * the CEFR.
 */
export function suggestedStage(level: Level | null): Stage {
  if (level === null) return 1;
  const mean = (level.expression + level.vocabulary + level.grammar) / 3;
  if (mean < 2.5) return 1;
  if (mean < 3.5) return 2;
  return mean < 4.5 ? 3 : 4;
}

/**
 * The first lesson of the office path that is not done, from the stage to
 * start from on, then in the stages before it. None once all are done.
 */
export function nextLesson(
  done: ReadonlySet<string | undefined>,
  from: Stage,
): Lesson | undefined {
  const left = LESSONS.filter(
    ({ id, stage }) => stage !== undefined && !done.has(id),
  );
  return left.find(({ stage = 0 }) => stage >= from) ?? left[0];
}
