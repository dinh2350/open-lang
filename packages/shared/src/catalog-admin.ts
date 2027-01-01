import { z } from 'zod';
import { pathKindSchema, pathSlugSchema, supportSchema } from './catalog.ts';

/** The most bytes of an import file. */
export const IMPORT_FILE_BYTES = 2 * 1024 * 1024;

/** One line of text: a break would reach the tutor as a line of its own. */
const line = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, { error: 'Không được để trống.' })
    .max(maxLength, { error: `Dài nhất ${String(maxLength)} ký tự.` })
    .regex(/^[^\r\n\u2028\u2029]*$/, { error: 'Không được xuống dòng.' });

const sentences = z
  .array(z.object({ english: line(200), meaning: line(200) }))
  .min(3, { error: 'Cần ít nhất 3 câu.' })
  .max(8, { error: 'Nhiều nhất 8 câu.' })
  .refine(
    (all) => new Set(all.map(({ english }) => english)).size === all.length,
    { error: 'Có câu tiếng Anh bị lặp lại.' },
  );

const lessonFields = z.object({
  kind: z.enum(['lesson', 'role_play']),
  title: line(80),
  goal: line(200),
  sentences,
  tasks: z
    .array(line(120))
    .min(2, { error: 'Cần ít nhất 2 nhiệm vụ.' })
    .max(3, { error: 'Nhiều nhất 3 nhiệm vụ.' }),
  role: z.object({ character: line(120), scene: line(300) }).optional(),
});

const hasRoleOnlyInRolePlay = ({
  kind,
  role,
}: {
  readonly kind: 'lesson' | 'role_play';
  readonly role?: unknown;
}) => (kind === 'role_play') === (role !== undefined);

const ROLE_ERROR = {
  error: 'Bài nhập vai cần có vai và bối cảnh; bài học thì không.',
  path: ['role'],
};

/** What an Admin writes of a lesson. */
export const lessonDraftSchema = lessonFields.refine(
  hasRoleOnlyInRolePlay,
  ROLE_ERROR,
);

export type LessonDraft = z.infer<typeof lessonDraftSchema>;

export const pathDraftSchema = z.object({
  title: line(60),
  audience: line(200),
  kind: pathKindSchema,
});

export type PathDraft = z.infer<typeof pathDraftSchema>;

/** The slug is set once: what Users chose goes by it. */
export const newPathSchema = pathDraftSchema.extend({
  slug: pathSlugSchema.refine((slug) => slug.length > 0),
});

export type NewPath = z.infer<typeof newPathSchema>;

export const stageDraftSchema = z.object({
  title: line(80),
  intro: line(200),
  support: supportSchema,
});

export type StageDraft = z.infer<typeof stageDraftSchema>;

export const topicDraftSchema = z.object({
  title: line(80),
  /** Where the book that frames the course treats it. */
  reference: line(120).optional(),
});

export type TopicDraft = z.infer<typeof topicDraftSchema>;

/** A part of the catalog, from the largest to the smallest. */
export const catalogLevelSchema = z.enum(['path', 'stage', 'topic', 'lesson']);

export type CatalogLevel = z.infer<typeof catalogLevelSchema>;

export const lessonStatusSchema = z.enum(['draft', 'published']);

export type LessonStatus = z.infer<typeof lessonStatusSchema>;

/** A lesson as an Admin sees it. */
export const adminLessonSchema = lessonFields.extend({
  id: z.string().min(1),
  status: lessonStatusSchema,
  isReviewed: z.boolean(),
  /** What a save names, so it never undoes one it did not see. */
  updatedAt: z.iso.datetime(),
});

export type AdminLesson = z.infer<typeof adminLessonSchema>;

/** Body of a request that saves a lesson. */
export const saveLessonRequestSchema = z.object({
  lesson: lessonDraftSchema,
  isReviewed: z.boolean(),
  updatedAt: z.iso.datetime(),
});

export type SaveLessonRequest = z.infer<typeof saveLessonRequestSchema>;

/** How many lessons a part has, and how many of them are out or read. */
const countsSchema = z.object({
  lessons: z.number().int().min(0),
  published: z.number().int().min(0),
  reviewed: z.number().int().min(0),
});

export type LessonCounts = z.infer<typeof countsSchema>;

const adminTopicRowSchema = topicDraftSchema.extend({
  id: z.string().min(1),
  counts: countsSchema,
});

export type AdminTopicRow = z.infer<typeof adminTopicRowSchema>;

const adminStageSchema = stageDraftSchema.extend({
  id: z.string().min(1),
  topics: z.array(adminTopicRowSchema),
});

export type AdminStage = z.infer<typeof adminStageSchema>;

const adminPathSchema = newPathSchema.extend({
  id: z.string().min(1),
  stages: z.array(adminStageSchema),
});

export type AdminPath = z.infer<typeof adminPathSchema>;

/** Body of the response with the whole catalog, without the lessons. */
export const adminCatalogSchema = z.object({ paths: z.array(adminPathSchema) });

export type AdminCatalog = z.infer<typeof adminCatalogSchema>;

/** Body of the response with one topic and its lessons. */
export const adminTopicSchema = topicDraftSchema.extend({
  id: z.string().min(1),
  lessons: z.array(adminLessonSchema),
});

export type AdminTopic = z.infer<typeof adminTopicSchema>;

/** Body of a request that puts the parts of one parent in this order. */
export const orderRequestSchema = z.object({
  level: catalogLevelSchema,
  ids: z.array(z.uuid()).min(1),
});

export type OrderRequest = z.infer<typeof orderRequestSchema>;

/** Body of a request that publishes or hides all lessons of a part. */
export const setStatusRequestSchema = z.object({
  level: catalogLevelSchema,
  id: z.uuid(),
  status: lessonStatusSchema,
});

export type SetStatusRequest = z.infer<typeof setStatusRequestSchema>;

export const setStatusResponseSchema = z.object({
  changed: z.number().int().min(0),
});

export type SetStatusResponse = z.infer<typeof setStatusResponseSchema>;

/** The id of what was made. */
export const createdSchema = z.object({ id: z.string().min(1) });

export type Created = z.infer<typeof createdSchema>;

const key = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const hasEachOnce = (keys: readonly string[]) =>
  new Set(keys).size === keys.length;

/**
 * A file of lessons. What it has beside these fields, such as a status, is
 * dropped: every lesson comes in as a draft that no teacher has read.
 */
export const importFileSchema = z.object({
  path: newPathSchema,
  stages: z
    .array(
      stageDraftSchema.extend({
        key,
        topics: z
          .array(
            topicDraftSchema.extend({
              key,
              lessons: z
                .array(
                  lessonFields
                    .extend({ key })
                    .refine(hasRoleOnlyInRolePlay, ROLE_ERROR),
                )
                .min(1),
            }),
          )
          .min(1),
      }),
    )
    .min(1)
    .refine(
      (stages) => {
        const topics = stages.flatMap((stage) => stage.topics);
        const lessons = topics.flatMap((topic) => topic.lessons);
        return [stages, topics, lessons].every((parts) =>
          hasEachOnce(parts.map((part) => part.key)),
        );
      },
      { error: 'Có mã bị dùng hai lần.' },
    ),
});

export type ImportFile = z.infer<typeof importFileSchema>;

/** Body of an import request; a dry run only says what would happen. */
export const importRequestSchema = z.object({
  isDryRun: z.boolean(),
  file: z.unknown(),
});

export type ImportRequest = z.infer<typeof importRequestSchema>;

/** What an import adds and leaves, or why it is refused. */
export const importResultSchema = z.object({
  problems: z.array(z.string()),
  added: z.object({
    stages: z.number().int().min(0),
    topics: z.number().int().min(0),
    lessons: z.number().int().min(0),
  }),
  /** The lessons that are there already, and stay as they are. */
  skippedLessons: z.number().int().min(0),
});

export type ImportResult = z.infer<typeof importResultSchema>;

/** The most problems to list: a file of the wrong kind has thousands. */
const MOST_PROBLEMS = 20;

/** What is wrong with a file, each with the key of the part it is in. */
export function importProblems(
  file: unknown,
  error: z.ZodError | undefined,
): string[] {
  return (error?.issues ?? []).slice(0, MOST_PROBLEMS).map((issue) => {
    let part = file;
    let name = '';
    let field: PropertyKey[] = [];
    for (const step of issue.path) {
      field.push(step);
      part = (part as Record<PropertyKey, unknown> | undefined)?.[step];
      const ownKey = (part as { key?: unknown } | null | undefined)?.key;
      if (typeof ownKey === 'string') {
        name = ownKey;
        field = [];
      }
    }
    const where = [name, field.join('.')].filter((text) => text !== '');
    return [where.join(', '), issue.message]
      .filter((text) => text !== '')
      .join(': ');
  });
}
