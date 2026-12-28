import { z } from 'zod';
import { LESSON_TEXTS } from './lesson-texts.ts';

/** The topics of the path, in the order it shows them. */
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

/**
 * One lesson of the path: a goal, the sentences the tutor teaches in order and
 * the tasks the Member tries with them.
 */
export const lessonSchema = z.object({
  id: z.string().min(1),
  topic: z.enum(LESSON_TOPICS.map((topic) => topic.id)),
  /**
   * Who the tutor plays and where, for a role play; both in English. A man's
   * part says so: it is shown and spoken as a man.
   */
  role: z
    .object({
      character: z.string().min(1),
      scene: z.string().min(1),
      voice: z.literal('man').optional(),
    })
    .optional(),
  title: z.string().min(1),
  goal: z.string().min(1),
  sentences: z
    .array(z.object({ english: z.string().min(1), meaning: z.string().min(1) }))
    .min(3)
    .max(6),
  tasks: z.array(z.string().min(1)).min(2).max(3),
});

export type Lesson = z.infer<typeof lessonSchema>;

/** A lesson as `lesson-texts.ts` writes it, one line per thing. */
function lessonOfText(block: string): Lesson {
  const [head = '', ...lines] = block.split('\n');
  const [id, topic, title, goal] = head.slice(1).split(' | ');
  const roleLine = lines.find((line) => line.startsWith('? '));
  const [character, scene, voice] = roleLine?.slice(2).split(' | ') ?? [];
  return lessonSchema.parse({
    id,
    topic,
    title,
    goal,
    ...(roleLine !== undefined && { role: { character, scene, voice } }),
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
export const LESSONS: readonly Lesson[] = LESSON_TEXTS.trim()
  .split('\n\n')
  .map(lessonOfText);

/** What the id of the test of a topic starts with. */
const TOPIC_TEST_PREFIX = 'test-';

/**
 * The test that ends each topic, by voice. It is started like a lesson and
 * holds every sentence of the topic, so it is longer than one.
 */
// A role play has no sentences to be tested on: it is its own test.
export const TOPIC_TESTS: readonly Lesson[] = LESSON_TOPICS.filter(
  (topic) => topic.id !== 'role-play',
).map((topic) => ({
  id: `${TOPIC_TEST_PREFIX}${topic.id}`,
  topic: topic.id,
  title: `Kiểm tra: ${topic.title}`,
  goal: 'Nói lại được các câu của chủ đề mà không được nhắc trước.',
  sentences: LESSONS.filter((lesson) => lesson.topic === topic.id).flatMap(
    ({ sentences }) => sentences,
  ),
  tasks: [
    'Nói bằng tiếng Anh mỗi tình huống gia sư đưa ra',
    'Nghe gia sư tóm tắt câu nào cần ôn lại',
  ],
}));

/** Whether this lesson is the test of a topic. */
export function isTopicTest({ id }: Lesson): boolean {
  return id.startsWith(TOPIC_TEST_PREFIX);
}

/** The lesson or topic test with this id, if the catalog has one. */
export function lessonById(id: string | undefined): Lesson | undefined {
  return [...LESSONS, ...TOPIC_TESTS].find((lesson) => lesson.id === id);
}
