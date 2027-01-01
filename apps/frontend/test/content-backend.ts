import {
  type AdminLesson,
  importRequestSchema,
  type ImportResult,
  lessonDraftSchema,
  newPathSchema,
  orderRequestSchema,
  pathDraftSchema,
  saveLessonRequestSchema,
  setStatusRequestSchema,
  stageDraftSchema,
  topicDraftSchema,
} from '@open-lang/shared';
import { http, HttpResponse } from 'msw';
import { backend } from './backend';

interface Topic {
  readonly id: string;
  title: string;
  reference?: string;
  lessons: AdminLesson[];
}

interface Stage {
  readonly id: string;
  title: string;
  intro: string;
  support: 1 | 2 | 3 | 4;
  topics: Topic[];
}

interface Path {
  readonly id: string;
  readonly slug: string;
  title: string;
  audience: string;
  kind: 'main' | 'extra';
  stages: Stage[];
}

let made = 0;
const nextId = () => {
  made += 1;
  return `0190a5b0-1111-7000-8000-${String(made).padStart(12, '0')}`;
};

export const contentLesson = (
  title: string,
  more: Partial<AdminLesson> = {},
): AdminLesson => ({
  id: nextId(),
  kind: 'lesson',
  title,
  goal: 'Báo trễ và hẹn lại giờ xong.',
  sentences: [
    { english: 'The report is late.', meaning: 'Báo cáo bị trễ.' },
    { english: 'I need one more day.', meaning: 'Tôi cần thêm một ngày.' },
    { english: 'I will send it tomorrow.', meaning: 'Mai tôi gửi.' },
  ],
  tasks: ['Báo trễ', 'Hẹn lại giờ'],
  status: 'draft',
  isReviewed: false,
  updatedAt: '2027-01-02T03:00:00.000Z',
  ...more,
});

const countsOf = (lessons: readonly AdminLesson[]) => ({
  lessons: lessons.length,
  published: lessons.filter(({ status }) => status === 'published').length,
  reviewed: lessons.filter(({ isReviewed }) => isReviewed).length,
});

const refuse = (statusCode: number) =>
  HttpResponse.json(
    { statusCode, message: 'Refused.' },
    { status: statusCode },
  );

const done = () => new HttpResponse(null, { status: 204 });

const byId = <Part extends { readonly id: string }>(
  parts: readonly Part[],
  id: unknown,
): Part => {
  const part = parts.find((one) => one.id === id);
  if (part === undefined) throw new Error(`There is no part ${String(id)}.`);
  return part;
};

/** What an import does in the test: a file names the problems it has. */
const importOf = (file: unknown): ImportResult => ({
  problems: (file as { problems?: string[] }).problems ?? [],
  added: { stages: 1, topics: 2, lessons: 5 },
  skippedLessons: 3,
});

/**
 * The backend's Admin API for the lessons, with these paths: "Nền tảng", which
 * is empty, and "Công việc" with the stage "Phối hợp" of two topics. The
 * rules of a refusal are tested with the backend; here a test asks for one.
 */
export function backendHasContent(lessons: AdminLesson[]) {
  const late: Topic = {
    id: nextId(),
    title: 'Báo trễ',
    reference: 'Business 1, mục 12',
    lessons,
  };
  const goals: Topic = { id: nextId(), title: 'Mục tiêu', lessons: [] };
  const paths: Path[] = [
    {
      id: nextId(),
      slug: 'foundation',
      title: 'Nền tảng',
      audience: 'Người học lại từ đầu',
      kind: 'main',
      stages: [],
    },
    {
      id: nextId(),
      slug: 'work',
      title: 'Công việc',
      audience: 'Người đi làm',
      kind: 'main',
      stages: [
        {
          id: nextId(),
          title: 'Phối hợp',
          intro: 'Làm việc với đồng nghiệp.',
          support: 2,
          topics: [late, goals],
        },
      ],
    },
  ];
  const stages = () => paths.flatMap((path) => path.stages);
  const topics = () => stages().flatMap((stage) => stage.topics);
  const imported: unknown[] = [];
  const at = (path: string) => `/api/admin/catalog${path}`;

  backend.use(
    http.get(at(''), () =>
      HttpResponse.json({
        paths: paths.map((path) => ({
          ...path,
          stages: path.stages.map((stage) => ({
            ...stage,
            topics: stage.topics.map((topic) => ({
              ...topic,
              counts: countsOf(topic.lessons),
            })),
          })),
        })),
      }),
    ),
    http.get(at('/topics/:id'), ({ params }) => {
      const topic = topics().find(({ id }) => id === params.id);
      return topic ? HttpResponse.json(topic) : refuse(404);
    }),
    http.post(at('/paths'), async ({ request }) => {
      const path = newPathSchema.parse(await request.json());
      if (paths.some(({ slug }) => slug === path.slug)) return refuse(409);
      const id = nextId();
      paths.push({ ...path, id, stages: [] });
      return HttpResponse.json({ id });
    }),
    http.post(at('/paths/:id/stages'), async ({ request, params }) => {
      const id = nextId();
      const stage = stageDraftSchema.parse(await request.json());
      byId(paths, params.id).stages.push({ ...stage, id, topics: [] });
      return HttpResponse.json({ id });
    }),
    http.post(at('/stages/:id/topics'), async ({ request, params }) => {
      const id = nextId();
      const topic = topicDraftSchema.parse(await request.json());
      byId(stages(), params.id).topics.push({ ...topic, id, lessons: [] });
      return HttpResponse.json({ id });
    }),
    http.post(at('/topics/:id/lessons'), async ({ request, params }) => {
      const lesson = lessonDraftSchema.parse(await request.json());
      const added = contentLesson(lesson.title, lesson);
      byId(topics(), params.id).lessons.push(added);
      return HttpResponse.json({ id: added.id });
    }),
    http.put(at('/paths/:id'), async ({ request, params }) => {
      const draft = pathDraftSchema.parse(await request.json());
      Object.assign(byId(paths, params.id), draft);
      return done();
    }),
    http.put(at('/stages/:id'), async ({ request, params }) => {
      const draft = stageDraftSchema.parse(await request.json());
      Object.assign(byId(stages(), params.id), draft);
      return done();
    }),
    http.put(at('/topics/:id'), async ({ request, params }) => {
      const draft = topicDraftSchema.parse(await request.json());
      Object.assign(byId(topics(), params.id), {
        reference: undefined,
        ...draft,
      });
      return done();
    }),
    http.put(at('/lessons/:id'), async ({ request, params }) => {
      const { lesson, isReviewed, updatedAt } = saveLessonRequestSchema.parse(
        await request.json(),
      );
      const stored = byId(lessons, params.id);
      if (stored.updatedAt !== updatedAt) return refuse(409);
      Object.assign(stored, lesson, {
        isReviewed,
        updatedAt: '2027-01-02T04:00:00.000Z',
      });
      return HttpResponse.json(stored);
    }),
    http.put(at('/order'), async ({ request }) => {
      const { level, ids } = orderRequestSchema.parse(await request.json());
      const lists = {
        path: [paths],
        stage: paths.map((path) => path.stages),
        topic: stages().map((stage) => stage.topics),
        lesson: [lessons],
      };
      const list = lists[level].find((parts) =>
        parts.some(({ id }) => id === ids[0]),
      );
      list?.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      return done();
    }),
    http.put(at('/status'), async ({ request }) => {
      const { level, id, status } = setStatusRequestSchema.parse(
        await request.json(),
      );
      const changed =
        level === 'lesson' ? lessons.filter((one) => one.id === id) : lessons;
      for (const lesson of changed) lesson.status = status;
      return HttpResponse.json({ changed: changed.length });
    }),
    http.delete(at('/topic/:id'), ({ params }) => {
      if (byId(topics(), params.id).lessons.length > 0) return refuse(409);
      for (const stage of stages()) {
        stage.topics = stage.topics.filter(({ id }) => id !== params.id);
      }
      return done();
    }),
    http.delete(at('/lesson/:id'), () => refuse(409)),
    http.post(at('/import'), async ({ request }) => {
      const { isDryRun, file } = importRequestSchema.parse(
        await request.json(),
      );
      if (!isDryRun) imported.push(file);
      return HttpResponse.json(importOf(file));
    }),
  );
  return { paths, late, goals, lessons, imported };
}
