import type {
  AdminPath,
  AdminStage,
  AdminTopicRow,
  CatalogLevel,
  LessonCounts,
} from '@open-lang/shared';

/** What each part is called in a sentence. */
export const LEVEL_NAMES: Readonly<Record<CatalogLevel, string>> = {
  path: 'lộ trình',
  stage: 'chặng',
  topic: 'chủ đề',
  lesson: 'bài',
};

/** Where a part is among those of the same parent. */
export interface Part {
  readonly level: CatalogLevel;
  readonly id: string;
  readonly title: string;
  readonly counts: LessonCounts;
  /** The ids of all parts of its parent, in order, its own too. */
  readonly siblings: readonly string[];
}

const add = (counts: readonly LessonCounts[]): LessonCounts => {
  const total = (field: keyof LessonCounts) =>
    counts.reduce((sum, one) => sum + one[field], 0);
  return {
    lessons: total('lessons'),
    published: total('published'),
    reviewed: total('reviewed'),
  };
};

export const stageCounts = (stage: AdminStage): LessonCounts =>
  add(stage.topics.map(({ counts }) => counts));

export const pathCounts = (path: AdminPath): LessonCounts =>
  add(path.stages.map(stageCounts));

/** The order with this part one place earlier or later. */
export function moved(
  siblings: readonly string[],
  id: string,
  by: -1 | 1,
): string[] {
  const from = siblings.indexOf(id);
  const others = siblings.filter((other) => other !== id);
  return others.toSpliced(from + by, 0, id);
}

/** The path and the stage a topic is in. */
export function placeOfTopic(
  paths: readonly AdminPath[],
  topicId: string | undefined,
):
  | {
      readonly path: AdminPath;
      readonly stage: AdminStage;
      readonly topic: AdminTopicRow;
    }
  | undefined {
  for (const path of paths) {
    for (const stage of path.stages) {
      const topic = stage.topics.find(({ id }) => id === topicId);
      if (topic !== undefined) return { path, stage, topic };
    }
  }
  return undefined;
}
