import {
  type CatalogLesson,
  type OutlineLesson,
  type PathKind,
  type PathOutline,
  type Support,
  topicTestOf,
} from '@open-lang/shared';
import { http, HttpResponse } from 'msw';

let made = 0;
const nextId = () => {
  made += 1;
  return `0190a5b0-0000-7000-8000-${String(made).padStart(12, '0')}`;
};

type NewLesson = Omit<CatalogLesson, 'support' | 'topicId'>;

/** A lesson of four sentences about the thing. */
const lesson = (title: string, thing: string): NewLesson => ({
  id: nextId(),
  kind: 'lesson',
  title,
  goal: `Nói về ${thing}.`,
  sentences: [
    { english: `I like the ${thing} here.`, meaning: 'Tôi thích ở đây.' },
    { english: `Where is the ${thing} now?`, meaning: 'Ở đâu rồi?' },
    { english: `We need a new ${thing}.`, meaning: 'Mình cần cái mới.' },
    { english: `Who moved the ${thing} yesterday?`, meaning: 'Ai đã dời?' },
  ],
  tasks: [`Hỏi về ${thing}`, `Kể về ${thing}`],
  isReviewed: true,
});

interface Topic {
  readonly id: string;
  readonly title: string;
  readonly lessons: readonly CatalogLesson[];
  readonly test: CatalogLesson | undefined;
}

interface Stage {
  readonly id: string;
  readonly title: string;
  readonly support: Support;
  readonly topics: readonly Topic[];
}

const stage = (
  title: string,
  support: Support,
  topics: Readonly<Record<string, readonly NewLesson[]>>,
): Stage => ({
  id: nextId(),
  title,
  support,
  topics: Object.entries(topics).map(([name, lessons]) => {
    const id = nextId();
    const whole = lessons.map((one) => ({ ...one, support, topicId: id }));
    return {
      id,
      title: name,
      lessons: whole,
      test: topicTestOf({ id, title: name }, whole),
    };
  }),
});

interface Path {
  readonly slug: string;
  readonly title: string;
  readonly audience: string;
  readonly kind: PathKind;
  readonly stages: readonly Stage[];
}

const PATHS: readonly Path[] = [
  {
    slug: 'foundation',
    title: 'Nền tảng',
    audience: 'Người học lại từ đầu',
    kind: 'main',
    stages: [
      stage('Những câu đầu tiên', 1, {
        'Làm quen': [lesson('Chào hàng xóm', 'garden')],
      }),
      stage('Chuyện hằng ngày', 2, {
        'Thói quen': [lesson('Buổi sáng', 'kitchen')],
      }),
      stage('Kể và hỏi', 3, {
        'Trò chuyện': [lesson('Hỏi thêm một câu', 'story')],
      }),
    ],
  },
  {
    slug: 'work',
    title: 'Công việc',
    audience: 'Người đi làm',
    kind: 'main',
    stages: [
      stage('Ngày đầu', 1, {
        'Chào hỏi, giới thiệu': [
          lesson('Gặp lần đầu', 'office'),
          lesson('Ngày đầu đi làm', 'badge'),
          {
            ...lesson('Nhập vai: Người mới', 'desk'),
            kind: 'role_play',
            role: {
              character: 'a new colleague',
              scene: 'You have coffee together.',
            },
          },
        ],
        'Việc của mình': [lesson('Hỏi về công việc', 'printer')],
      }),
      stage('Việc hằng ngày', 2, {
        'Nhắn tin': [lesson('Nhắn hỏi nhanh', 'phone')],
      }),
      stage('Phối hợp', 3, {
        Họp: [
          { ...lesson('Xin nói trong cuộc họp', 'agenda'), isReviewed: false },
        ],
      }),
    ],
  },
  {
    slug: 'grammar',
    title: 'Ngữ pháp',
    audience: 'Ai cần ôn một điểm ngữ pháp',
    kind: 'extra',
    stages: [
      stage('Thì', 2, { 'Hiện tại': [lesson('Việc thường làm', 'window')] }),
    ],
  },
];

const TOPICS = PATHS.flatMap(({ slug, stages }) =>
  stages.flatMap(({ topics }) =>
    topics.map((topic) => ({ ...topic, pathSlug: slug })),
  ),
);

const LESSONS = TOPICS.flatMap(({ lessons, test, pathSlug }) =>
  [...lessons, ...(test === undefined ? [] : [test])].map((one) => ({
    lesson: one,
    pathSlug,
  })),
);

/** The published lesson or topic test with this id, and its path. */
export function placedLesson(id: string) {
  const placed = LESSONS.find((one) => one.lesson.id === id);
  if (placed === undefined) throw new Error(`There is no lesson ${id}.`);
  return placed;
}

/** The published lesson, or the topic test, of this name. */
export function lessonTitled(title: string): CatalogLesson {
  const placed = LESSONS.find((one) => one.lesson.title === title);
  if (placed === undefined) throw new Error(`There is no lesson ${title}.`);
  return placed.lesson;
}

/** The first lesson of the path the test Members follow. */
export const FIRST_LESSON = lessonTitled('Gặp lần đầu');

const toOutline = ({ sentences, ...one }: CatalogLesson): OutlineLesson => ({
  id: one.id,
  kind: one.kind,
  title: one.title,
  goal: one.goal,
  isReviewed: one.isReviewed,
  sentenceCount: sentences.length,
});

function outlineOf(path: Path): PathOutline {
  const topics = path.stages.flatMap((one) => one.topics);
  return {
    ...path,
    topicCount: topics.length,
    lessonCount: topics.flatMap(({ lessons }) => lessons).length,
    stages: path.stages.map((one) => ({
      ...one,
      intro: `Giới thiệu: ${one.title}.`,
      topics: one.topics.map(({ test, ...topic }) => ({
        ...topic,
        lessons: topic.lessons.map(toOutline),
        ...(test && { test: toOutline(test) }),
      })),
    })),
  };
}

/** The path as the backend outlines it. */
export function outlineTitled(title: string): PathOutline {
  const path = PATHS.find((one) => one.title === title);
  if (path === undefined) throw new Error(`There is no path ${title}.`);
  return outlineOf(path);
}

const orMissing = (body: object | undefined) =>
  body === undefined
    ? HttpResponse.json(
        { statusCode: 404, message: 'Not Found' },
        { status: 404 },
      )
    : HttpResponse.json(body);

/** What the backend has published. */
export const catalogHandlers = [
  http.get('/api/catalog/paths', () =>
    HttpResponse.json({ paths: PATHS.map(outlineOf) }),
  ),
  http.get<{ slug: string }>('/api/catalog/paths/:slug', ({ params }) => {
    const path = PATHS.find(({ slug }) => slug === params.slug);
    return orMissing(path && outlineOf(path));
  }),
  http.get<{ id: string }>('/api/catalog/lessons/:id', ({ params }) =>
    orMissing(LESSONS.find((one) => one.lesson.id === params.id)?.lesson),
  ),
  http.get<{ id: string }>(
    '/api/catalog/stages/:id/sentences',
    ({ params }) => {
      const found = PATHS.flatMap(({ stages }) => stages).find(
        ({ id }) => id === params.id,
      );
      return orMissing(
        found && {
          sentences: found.topics
            .flatMap(({ lessons }) => lessons)
            .filter(({ kind }) => kind === 'lesson')
            .flatMap(({ sentences }) => sentences),
        },
      );
    },
  ),
];
