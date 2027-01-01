import {
  type AdminLesson,
  adminLessonSchema,
  type CatalogLesson,
  catalogLessonSchema,
  type LessonDraft,
} from '@open-lang/shared';
import type { CatalogLesson as LessonRow } from '../generated/prisma/client.js';

/** The order an Admin put the parts of the catalog in. */
export const IN_ORDER = [{ position: 'asc' as const }, { id: 'asc' as const }];

/** Who the tutor plays, for a role play. */
function roleOf({ character, scene }: LessonRow): LessonDraft['role'] {
  return character === null || scene === null
    ? undefined
    : { character, scene };
}

/** The stored lesson as a Member has it. */
export function toCatalogLesson(
  row: LessonRow,
  support: number,
): CatalogLesson {
  return catalogLessonSchema.parse({ ...row, role: roleOf(row), support });
}

/** The stored lesson as an Admin sees it. */
export function toAdminLesson(row: LessonRow): AdminLesson {
  return adminLessonSchema.parse({
    ...row,
    role: roleOf(row),
    updatedAt: row.updatedAt.toISOString(),
  });
}

/** What an Admin wrote of a lesson, as it is stored. */
export function toLessonFields({
  kind,
  title,
  goal,
  sentences,
  tasks,
  role,
}: LessonDraft) {
  return {
    kind,
    title,
    goal,
    sentences,
    tasks,
    character: role?.character ?? null,
    scene: role?.scene ?? null,
  };
}
