import { z } from 'zod';
import type { Level } from './conversation-report.ts';

/** How much Vietnamese the tutor speaks: all of it at 1, hardly any at 4. */
export const supportSchema = z.literal([1, 2, 3, 4]);

export type Support = z.infer<typeof supportSchema>;

/** A main path is followed; an extra one is dipped into. */
export const pathKindSchema = z.enum(['main', 'extra']);

export type PathKind = z.infer<typeof pathKindSchema>;

/** The short name of a path, which its address and the User's choice use. */
export const pathSlugSchema = z
  .string()
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    error: 'Chỉ dùng chữ thường không dấu, số và dấu gạch nối.',
  });

/** A test is made of the lessons of its topic, and is stored nowhere. */
export const lessonKindSchema = z.enum(['lesson', 'role_play', 'test']);

export type LessonKind = z.infer<typeof lessonKindSchema>;

const sentenceSchema = z.object({
  english: z.string().min(1),
  meaning: z.string().min(1),
});

export type Sentence = z.infer<typeof sentenceSchema>;

/** What the tutor is told of a lesson, whoever wrote it. */
export const lessonBriefSchema = z.object({
  kind: lessonKindSchema.default('lesson'),
  /** None for a lesson written for the User. */
  support: supportSchema.optional(),
  title: z.string().min(1),
  goal: z.string().min(1),
  sentences: z.array(sentenceSchema).min(1),
  tasks: z.array(z.string().min(1)),
  /** Who the tutor plays and where, for a role play; both in English. */
  role: z
    .object({ character: z.string().min(1), scene: z.string().min(1) })
    .optional(),
});

export type LessonBrief = z.infer<typeof lessonBriefSchema>;

/** One lesson of a path, whole. */
export const catalogLessonSchema = lessonBriefSchema.extend({
  id: z.string().min(1),
  kind: lessonKindSchema,
  support: supportSchema,
  topicId: z.string().min(1),
  /** Whether a teacher of English has read it. */
  isReviewed: z.boolean(),
});

export type CatalogLesson = z.infer<typeof catalogLessonSchema>;

/** A lesson in the outline of its path, without its sentences. */
export const outlineLessonSchema = z.object({
  id: z.string().min(1),
  kind: lessonKindSchema,
  title: z.string().min(1),
  goal: z.string().min(1),
  isReviewed: z.boolean(),
  sentenceCount: z.number().int().min(1),
});

export type OutlineLesson = z.infer<typeof outlineLessonSchema>;

const outlineTopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  lessons: z.array(outlineLessonSchema).min(1),
  /** None for a topic of role plays alone. */
  test: outlineLessonSchema.optional(),
});

export type OutlineTopic = z.infer<typeof outlineTopicSchema>;

const outlineStageSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  intro: z.string().min(1),
  support: supportSchema,
  topics: z.array(outlineTopicSchema).min(1),
});

export type OutlineStage = z.infer<typeof outlineStageSchema>;

export const pathSummarySchema = z.object({
  slug: pathSlugSchema,
  title: z.string().min(1),
  /** Whom it is for. */
  audience: z.string().min(1),
  kind: pathKindSchema,
  topicCount: z.number().int().min(1),
  lessonCount: z.number().int().min(1),
});

export type PathSummary = z.infer<typeof pathSummarySchema>;

/** Body of the response that lists the paths that have something to learn. */
export const pathListSchema = z.object({ paths: z.array(pathSummarySchema) });

export type PathList = z.infer<typeof pathListSchema>;

/** A path with all there is to choose from in it. */
export const pathOutlineSchema = pathSummarySchema.extend({
  stages: z.array(outlineStageSchema).min(1),
});

export type PathOutline = z.infer<typeof pathOutlineSchema>;

/** Body of the response that lists the sentences of a stage. */
export const stageSentencesSchema = z.object({
  sentences: z.array(sentenceSchema),
});

export type StageSentences = z.infer<typeof stageSentencesSchema>;

/** What the id of the test of a topic has before the id of the topic. */
export const TOPIC_TEST_PREFIX = 'test-';

/** The id a lesson of a path, or the test of a topic, is started with. */
export const lessonIdSchema = z.union([
  z.uuid(),
  z
    .string()
    .startsWith(TOPIC_TEST_PREFIX)
    .refine(
      (id) => z.uuid().safeParse(id.slice(TOPIC_TEST_PREFIX.length)).success,
    ),
]);

/** What the test of the topic with this title is called. */
export const topicTestTitle = (title: string): string => `Kiểm tra: ${title}`;

/**
 * The test that ends a topic, by voice: every sentence its lessons teach. None
 * for a topic without a lesson, as a role play has no sentences of its own.
 */
export function topicTestOf(
  topic: { readonly id: string; readonly title: string },
  lessons: readonly CatalogLesson[],
): CatalogLesson | undefined {
  const taught = lessons.filter(({ kind }) => kind === 'lesson');
  if (taught.length === 0) return undefined;
  const sentences = new Map(
    taught
      .flatMap((lesson) => lesson.sentences)
      .map((sentence) => [sentence.english, sentence]),
  );
  return {
    id: `${TOPIC_TEST_PREFIX}${topic.id}`,
    kind: 'test',
    topicId: topic.id,
    support: taught[0].support,
    title: topicTestTitle(topic.title),
    goal: 'Nói lại được các câu của chủ đề mà không được nhắc trước.',
    isReviewed: taught.every(({ isReviewed }) => isReviewed),
    sentences: [...sentences.values()],
    tasks: [
      'Nói bằng tiếng Anh mỗi tình huống gia sư đưa ra',
      'Nghe gia sư tóm tắt câu nào cần ôn lại',
    ],
  };
}

/** How well a User says they speak: hardly at all, a little, or in a chat. */
export const selfLevelSchema = z.enum(['none', 'some', 'chat']);

export type SelfLevel = z.infer<typeof selfLevelSchema>;

/** What a User learns English for: everyday talk or their work. */
export type LearningGoal = 'daily' | 'work';

/** The paths the two questions lead to, by the slug they are imported with. */
export type QuestionPath = 'foundation' | 'work';

/**
 * The path that suits a User. One who hardly speaks starts with the basics
 * whatever they learn for: the path for work takes some English for granted.
 */
export function recommendedPath(
  goal: LearningGoal,
  selfLevel: SelfLevel,
): QuestionPath {
  return goal === 'work' && selfLevel !== 'none' ? 'work' : 'foundation';
}

const SELF_LEVEL_SUPPORT: Readonly<Record<SelfLevel, Support>> = {
  none: 1,
  some: 2,
  chat: 3,
};

/**
 * The support a User starts with: by the level check, else by what they said
 * of themselves, else the most. The bounds are ours: the scores are not
 * measured against the CEFR.
 */
export function startSupport(
  level: Level | null,
  selfLevel: SelfLevel | null,
): Support {
  if (level === null) return SELF_LEVEL_SUPPORT[selfLevel ?? 'none'];
  const mean = (level.expression + level.vocabulary + level.grammar) / 3;
  if (mean < 2.5) return 1;
  if (mean < 3.5) return 2;
  return mean < 4.5 ? 3 : 4;
}

/** Every lesson of the path, in order; no topic test. */
export const lessonsOf = ({
  stages,
}: Pick<PathOutline, 'stages'>): OutlineLesson[] =>
  stages.flatMap(({ topics }) => topics).flatMap(({ lessons }) => lessons);

/**
 * The first lesson of the path that is not done, from the first stage of this
 * support on, then in the stages before it. None once all are done.
 */
export function nextLesson(
  { stages }: Pick<PathOutline, 'stages'>,
  done: ReadonlySet<string | undefined>,
  from: Support,
): OutlineLesson | undefined {
  const start = Math.max(
    0,
    stages.findIndex(({ support }) => support >= from),
  );
  return lessonsOf({
    stages: [...stages.slice(start), ...stages.slice(0, start)],
  }).find(({ id }) => !done.has(id));
}
