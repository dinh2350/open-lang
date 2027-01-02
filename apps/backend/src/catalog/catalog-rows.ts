import {
  type AdminLesson,
  adminLessonSchema,
  type CatalogLesson,
  catalogLessonSchema,
  type LessonDraft,
} from '@open-lang/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** The order an Admin put the parts of the catalog in. */
export const IN_ORDER = [{ position: 'asc' as const }, { id: 'asc' as const }];

const SENTENCE_ORDER = { position: 'asc' } as const;

/** A lesson with its sentences. */
export const WITH_SENTENCES = {
  sentences: {
    orderBy: SENTENCE_ORDER,
    select: { sentence: { select: { english: true, meaning: true } } },
  },
} satisfies Prisma.CatalogLessonInclude;

/** A lesson with its sentences, and how many lessons have each. */
export const WITH_SHARED_SENTENCES = {
  sentences: {
    orderBy: SENTENCE_ORDER,
    select: {
      sentence: {
        select: {
          id: true,
          english: true,
          meaning: true,
          _count: { select: { lessons: true } },
        },
      },
    },
  },
} satisfies Prisma.CatalogLessonInclude;

type LessonRow = Prisma.CatalogLessonGetPayload<{
  include: typeof WITH_SENTENCES;
}>;
type SharedLessonRow = Prisma.CatalogLessonGetPayload<{
  include: typeof WITH_SHARED_SENTENCES;
}>;

/** Who the tutor plays, for a role play. */
function roleOf({
  character,
  scene,
}: Pick<LessonRow, 'character' | 'scene'>): LessonDraft['role'] {
  return character === null || scene === null
    ? undefined
    : { character, scene };
}

/** The stored lesson as a Member has it. */
export function toCatalogLesson(
  row: LessonRow,
  support: number,
): CatalogLesson {
  return catalogLessonSchema.parse({
    ...row,
    sentences: row.sentences.map(({ sentence }) => sentence),
    role: roleOf(row),
    support,
  });
}

/** The stored lesson as an Admin sees it. */
export function toAdminLesson(row: SharedLessonRow): AdminLesson {
  return adminLessonSchema.parse({
    ...row,
    sentences: row.sentences.map(({ sentence: { _count, ...sentence } }) => ({
      ...sentence,
      lessonCount: _count.lessons,
    })),
    role: roleOf(row),
    updatedAt: row.updatedAt.toISOString(),
  });
}

/** What an Admin wrote of a lesson, as it is stored, but for its sentences. */
export function toLessonFields({
  kind,
  title,
  goal,
  tasks,
  role,
}: Omit<LessonDraft, 'sentences'>) {
  return {
    kind,
    title,
    goal,
    tasks,
    character: role?.character ?? null,
    scene: role?.scene ?? null,
  };
}
