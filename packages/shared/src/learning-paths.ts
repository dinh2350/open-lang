import { z } from 'zod';
import { BEGINNER_STAGES } from './beginner-stages.ts';
import type { Level } from './conversation-report.ts';
import { type Lesson, LESSONS } from './lessons.ts';
import { CONFIDENT_STAGES } from './confident-stages.ts';
import { OFFICE_STAGES } from './office-stages.ts';

export const learningPathIdSchema = z.enum(['beginner', 'office', 'confident']);

/** Which path a User follows. */
export type LearningPathId = z.infer<typeof learningPathIdSchema>;

/** The path of a User who would rather not choose. */
export const DEFAULT_PATH: LearningPathId = 'office';

/** How well a User says they speak: hardly at all, a little, or in a chat. */
export const selfLevelSchema = z.enum(['none', 'some', 'chat']);

export type SelfLevel = z.infer<typeof selfLevelSchema>;

/** What a User learns English for: everyday talk or their work. */
export type LearningGoal = 'daily' | 'work';

/** A topic of a path; the same one may be in several paths. */
export interface PathTopic {
  readonly id: Lesson['topic'];
  readonly title: string;
  /** Where the book "English for Everyone" treats it, if it does. */
  readonly book?: string;
}

export interface PathStage {
  /** Its place in the path; 1 is the most basic. */
  readonly id: number;
  readonly title: string;
  readonly intro: string;
  /** The topics in the order to learn them. */
  readonly topics: readonly PathTopic[];
}

export interface LearningPath {
  readonly id: LearningPathId;
  readonly title: string;
  readonly audience: string;
  readonly stages: readonly PathStage[];
  /** The stage to start from, by how well the User says they speak. */
  readonly startStages: Readonly<Record<SelfLevel, number>>;
}

/** Every path, from basic to advanced. */
export const LEARNING_PATHS: readonly LearningPath[] = [
  {
    id: 'beginner',
    title: 'Bắt đầu lại từ đầu',
    audience: 'Cho người mất gốc hoặc lâu rồi không dùng tiếng Anh.',
    stages: BEGINNER_STAGES,
    startStages: { none: 1, some: 2, chat: 4 },
  },
  {
    id: 'office',
    title: 'Tiếng Anh văn phòng',
    audience: 'Cho người đi làm: họp, email, gọi điện, trình bày.',
    stages: OFFICE_STAGES,
    startStages: { none: 1, some: 1, chat: 2 },
  },
  {
    id: 'confident',
    title: 'Giao tiếp tự tin',
    audience: 'Cho người trò chuyện được nhưng còn lúng túng.',
    stages: CONFIDENT_STAGES,
    startStages: { none: 1, some: 1, chat: 1 },
  },
];

export function learningPath(id: LearningPathId): LearningPath {
  const path = LEARNING_PATHS.find((candidate) => candidate.id === id);
  if (path === undefined) throw new Error(`There is no path "${id}".`);
  return path;
}

/**
 * The path that suits a User. One who hardly speaks starts with the basics
 * whatever they learn for: the office path takes some English for granted.
 */
export function recommendedPath(
  goal: LearningGoal,
  selfLevel: SelfLevel,
): LearningPathId {
  if (selfLevel === 'none') return 'beginner';
  if (goal === 'work') return 'office';
  return selfLevel === 'chat' ? 'confident' : 'beginner';
}

/**
 * The stage a level check suggests, by the mean of its scores. The bounds are
 * ours: the scores are not measured against the CEFR.
 */
function checkedStage({ expression, vocabulary, grammar }: Level): number {
  const mean = (expression + vocabulary + grammar) / 3;
  if (mean < 2.5) return 1;
  if (mean < 3.5) return 2;
  return mean < 4.5 ? 3 : 4;
}

/**
 * The stage of the path to start from: by the level check, else by what the
 * User said of themselves, else the first.
 */
export function startStage(
  path: LearningPath,
  level: Level | null,
  selfLevel: SelfLevel | null,
): number {
  if (level !== null) return checkedStage(level);
  return selfLevel === null ? 1 : path.startStages[selfLevel];
}

/** The lessons of these topics, in the order to learn them. */
export function lessonsOfTopics(
  topics: readonly PathTopic[],
): readonly Lesson[] {
  return topics.flatMap(({ id }) =>
    LESSONS.filter(({ topic }) => topic === id),
  );
}

/** The lessons of the path, in the order to learn them. */
export function lessonsOfPath({ stages }: LearningPath): readonly Lesson[] {
  return stages.flatMap(({ topics }) => lessonsOfTopics(topics));
}

/**
 * The first lesson of the path that is not done, from the stage to start from
 * on, then in the stages before it. None once all are done.
 */
export function nextLesson(
  path: LearningPath,
  done: ReadonlySet<string | undefined>,
  from: number,
): Lesson | undefined {
  const later = path.stages.filter(({ id }) => id >= from);
  const before = path.stages.filter(({ id }) => id < from);
  return [...later, ...before]
    .flatMap(({ topics }) => lessonsOfTopics(topics))
    .find(({ id }) => !done.has(id));
}
