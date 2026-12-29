import { z } from 'zod';
import { LESSON_TEXTS } from './lesson-texts.ts';
import { BEGINNER_STAGES, type BeginnerTopicId } from './beginner-stages.ts';
import { CONFIDENT_STAGES, type ConfidentTopicId } from './confident-stages.ts';
import { LESSON_SOURCES, type LessonSourceId } from './lesson-sources.ts';
import { OFFICE_STAGES, type OfficeTopicId } from './office-stages.ts';
import { PATH_LESSONS } from './path-lessons.ts';

/** The topics beside the paths, in the order the path page shows them. */
export const LESSON_TOPICS = [
  { id: 'meetings', title: 'Họp' },
  { id: 'work-chat', title: 'Nhắn tin công việc' },
  { id: 'small-talk', title: 'Trò chuyện' },
  { id: 'email', title: 'Email' },
  { id: 'presentation', title: 'Thuyết trình' },
  { id: 'interview', title: 'Phỏng vấn' },
  { id: 'customers', title: 'Khách hàng' },
  { id: 'feedback', title: 'Góp ý' },
  { id: 'role-play', title: 'Nhập vai' },
  { id: 'ielts', title: 'IELTS Speaking' },
] as const;

interface PathTopicTitle {
  readonly id: OfficeTopicId | BeginnerTopicId | ConfidentTopicId;
  readonly title: string;
}

const officeTopics: readonly PathTopicTitle[] = OFFICE_STAGES.flatMap(
  ({ topics }) => [...topics],
);

/** The topics of the paths; one that several paths have is here once. */
const pathTopics: readonly PathTopicTitle[] = [
  ...officeTopics,
  ...BEGINNER_STAGES.flatMap(({ topics }): PathTopicTitle[] => [
    ...topics,
  ]).filter(({ id }) => !officeTopics.some((topic) => topic.id === id)),
  ...CONFIDENT_STAGES.flatMap(({ topics }): PathTopicTitle[] => [...topics]),
];

/** How hard a lesson of a path is: 1 is the most basic. */
const stageSchema = z.literal([1, 2, 3, 4]);

export type Stage = z.infer<typeof stageSchema>;

/** Where a sentence comes from, and how close to its source it is. */
const sentenceSourceSchema = z.object({
  id: z.enum(Object.keys(LESSON_SOURCES) as LessonSourceId[]),
  /** Word for word, or adapted. */
  origin: z.enum(['quoted', 'adapted']),
  /** The words of the source, for an adapted sentence. */
  original: z.string().min(1).optional(),
});

/**
 * One lesson: a goal, the sentences the tutor teaches in order and
 * the tasks the Member tries with them.
 */
export const lessonSchema = z.object({
  id: z.string().min(1),
  topic: z.enum([
    ...LESSON_TOPICS.map((topic) => topic.id),
    ...pathTopics.map((topic) => topic.id),
  ]),
  /**
   * How much Vietnamese the tutor speaks: all of it at 1, hardly any at 4.
   * None for a lesson beside the paths.
   */
  stage: stageSchema.optional(),
  /**
   * Who the tutor plays and where, for a role play; both in English.
   */
  role: z
    .object({
      character: z.string().min(1),
      scene: z.string().min(1),
    })
    .optional(),
  title: z.string().min(1),
  goal: z.string().min(1),
  sentences: z
    .array(
      z.object({
        english: z.string().min(1),
        meaning: z.string().min(1),
        source: sentenceSourceSchema.optional(),
      }),
    )
    .min(3)
    // A role play that ends a topic has the sentences of its two lessons.
    .max(8),
  tasks: z.array(z.string().min(1)).min(2).max(3),
});

export type Lesson = z.infer<typeof lessonSchema>;

/** A lesson as `lesson-texts.ts` writes it, one line per thing. */
function lessonOfText(block: string): Lesson {
  const [head = '', ...lines] = block.split('\n');
  const [id, topic, title, goal] = head.slice(1).split(' | ');
  const roleLine = lines.find((line) => line.startsWith('? '));
  const [character, scene] = roleLine?.slice(2).split(' | ') ?? [];
  return lessonSchema.parse({
    id,
    topic,
    title,
    goal,
    ...(roleLine !== undefined && { role: { character, scene } }),
    sentences: lines
      .filter((line) => line.includes(' = '))
      .map((line) => {
        const [english, meaning] = line.split(' = ');
        return { english, meaning };
      }),
    tasks: lines
      .filter((line) => line.startsWith('* '))
      .map((line) => line.slice(2)),
  });
}

/**
 * The catalog. It is part of the app, not data: changing a lesson is a change
 * to review, and the Agent reads only what is here, never words a client sends.
 */
export const LESSONS: readonly Lesson[] = [
  ...LESSON_TEXTS.trim().split('\n\n').map(lessonOfText),
  ...PATH_LESSONS.map((lesson) => lessonSchema.parse(lesson)),
];

/** What the id of the test of a topic starts with. */
const TOPIC_TEST_PREFIX = 'test-';

/**
 * The test that ends each topic, by voice. It is started like a lesson and
 * holds every sentence of the topic, so it is longer than one.
 */
export const TOPIC_TESTS: readonly Lesson[] = [
  ...LESSON_TOPICS,
  ...pathTopics,
].flatMap((topic) => {
  // A role play has no sentences of its own to be tested on.
  const lessons = LESSONS.filter(
    (lesson) => lesson.topic === topic.id && lesson.role === undefined,
  );
  if (lessons.length === 0) return [];
  return [
    {
      id: `${TOPIC_TEST_PREFIX}${topic.id}`,
      topic: topic.id,
      stage: lessons[0].stage,
      title: `Kiểm tra: ${topic.title}`,
      goal: 'Nói lại được các câu của chủ đề mà không được nhắc trước.',
      sentences: lessons.flatMap(({ sentences }) => sentences),
      tasks: [
        'Nói bằng tiếng Anh mỗi tình huống gia sư đưa ra',
        'Nghe gia sư tóm tắt câu nào cần ôn lại',
      ],
    },
  ];
});

/** Whether this lesson is the test of a topic. */
export function isTopicTest({ id }: Lesson): boolean {
  return id.startsWith(TOPIC_TEST_PREFIX);
}

/** The lesson or topic test with this id, if the catalog has one. */
export function lessonById(id: string | undefined): Lesson | undefined {
  return [...LESSONS, ...TOPIC_TESTS].find((lesson) => lesson.id === id);
}
