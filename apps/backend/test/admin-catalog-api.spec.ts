import {
  type AdminCatalog,
  adminCatalogSchema,
  adminLessonSchema,
  adminTopicSchema,
  createdSchema,
  importResultSchema,
  setStatusResponseSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lessonColumnsOf } from '../src/conversations/lesson-columns.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signInFirstAdmin } from './support/admins.js';
import {
  addWorkPath,
  idsOf,
  lessonAbout,
  workFile,
} from './support/catalog.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const UNKNOWN = '0190a5b0-0000-7000-8000-000000000000';

describe('/api/admin/catalog', () => {
  let app: INestApplication<App>;
  let admin: string;

  beforeEach(async () => {
    app = await startTestApp();
    admin = (await signInFirstAdmin(app)).authToken;
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  const send = (
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    body?: object,
    authToken = admin,
  ) =>
    request(app.getHttpServer())
      [method](`/api/admin/catalog${path}`)
      .auth(authToken, { type: 'bearer' })
      .send(body);

  const tree = async (): Promise<AdminCatalog> =>
    adminCatalogSchema.parse((await send('get', '')).body);

  const create = async (path: string, body: object): Promise<string> => {
    const response = await send('post', path, body);
    expect(response.status).toBe(201);
    return createdSchema.parse(response.body).id;
  };

  const importFile = async (file: unknown, isDryRun = false) => {
    const response = await send('post', '/import', { file, isDryRun });
    expect(response.status).toBe(200);
    return importResultSchema.parse(response.body);
  };

  const stored = () => app.get(PrismaService).catalogLesson.count();

  it.each([
    ['get', ''],
    ['post', '/import'],
    ['put', '/status'],
    ['delete', `/lesson/${UNKNOWN}`],
  ] as const)('refuses a Member: %s %s', async (method, path) => {
    const member = (await registerUser(app)).authToken;

    expect((await send(method, path, {}, member)).status).toBe(403);
  });

  it('builds a path from nothing, and it comes out once published', async () => {
    const path = { title: 'Mới', audience: 'Ai cũng được', kind: 'main' };
    const pathId = await create('/paths', { ...path, slug: 'new' });
    const stageId = await create(`/paths/${pathId}/stages`, {
      title: 'Chặng',
      intro: 'Vào đề.',
      support: 1,
    });
    const topicId = await create(`/stages/${stageId}/topics`, {
      title: 'Chủ đề',
    });
    const lessonId = await create(
      `/topics/${topicId}/lessons`,
      lessonAbout('desk'),
    );

    const [made] = (await tree()).paths;
    expect(made.stages[0].topics[0].counts).toEqual({
      lessons: 1,
      published: 0,
      reviewed: 0,
    });
    const response = await send('put', '/status', {
      level: 'lesson',
      id: lessonId,
      status: 'published',
    });
    expect(setStatusResponseSchema.parse(response.body)).toEqual({
      changed: 1,
    });
    const outline = await request(app.getHttpServer())
      .get('/api/catalog/paths/new')
      .auth(admin, { type: 'bearer' });
    expect(outline.status).toBe(200);
  });

  it('refuses a path with a slug that is taken, and a part of nothing', async () => {
    await addWorkPath(app);
    const path = { title: 'Mới', audience: 'Ai', kind: 'extra' };

    expect(
      (await send('post', '/paths', { ...path, slug: 'work' })).status,
    ).toBe(409);
    expect(
      (await send('post', `/stages/${UNKNOWN}/topics`, { title: 'Mới' }))
        .status,
    ).toBe(404);
    expect((await send('get', `/topics/${UNKNOWN}`)).status).toBe(404);
  });

  it('changes the words of a path, a stage and a topic', async () => {
    await addWorkPath(app);
    const before = (await tree()).paths[0];
    const stage = before.stages[0];
    const changes = [
      [`/paths/${before.id}`, { title: 'P', audience: 'A', kind: 'extra' }],
      [`/stages/${stage.id}`, { title: 'S', intro: 'I', support: 4 }],
      // Left out, the reference is taken away.
      [`/topics/${stage.topics[0].id}`, { title: 'T' }],
    ] as const;

    for (const [path, body] of changes) {
      expect((await send('put', path, body)).status).toBe(204);
    }

    const after = (await tree()).paths[0];
    expect(after).toMatchObject({ title: 'P', kind: 'extra', slug: 'work' });
    expect(after.stages[0]).toMatchObject({ title: 'S', support: 4 });
    expect(after.stages[0].topics[0].title).toBe('T');
    expect(after.stages[0].topics[0].reference).toBeUndefined();
  });

  async function lessonOf(title: string) {
    const { topicId } = await idsOf(app, title);
    const topic = adminTopicSchema.parse(
      (await send('get', `/topics/${topicId}`)).body,
    );
    const lesson = topic.lessons.find((one) => one.title === title);
    if (lesson === undefined) throw new Error(`There is no lesson ${title}.`);
    return lesson;
  }

  it('saves a lesson, and not over a change the Admin has not seen', async () => {
    await addWorkPath(app);
    const { id, updatedAt } = await lessonOf('Bài printer');
    const save = (title: string) =>
      send('put', `/lessons/${id}`, {
        lesson: { ...lessonAbout('scanner'), title },
        isReviewed: true,
        updatedAt,
      });

    const first = await save('Của tôi');
    expect(adminLessonSchema.parse(first.body)).toMatchObject({
      title: 'Của tôi',
      isReviewed: true,
      status: 'published',
    });
    expect((await save('Của người khác')).status).toBe(409);
    expect((await lessonOf('Của tôi')).sentences[0].english).toBe(
      'I need the scanner today.',
    );
  });

  /** Another lesson with the first sentence of the lesson about a printer. */
  async function shareFirstSentence() {
    const other = await idsOf(app, 'Bài ticket');
    const [shared, ...rest] = (await lessonOf('Bài printer')).sentences;
    const ticket = await lessonOf('Bài ticket');
    const response = await send('put', `/lessons/${other.id}`, {
      lesson: {
        ...lessonAbout('ticket'),
        sentences: [
          { english: shared.english, meaning: shared.meaning },
          ...ticket.sentences.slice(1),
        ],
      },
      isReviewed: false,
      updatedAt: ticket.updatedAt,
    });
    expect(response.status).toBe(200);
    return { shared, rest };
  }

  const reword = async (isForThisLesson: boolean) => {
    const { id, updatedAt } = await lessonOf('Bài printer');
    const { shared, rest } = await shareFirstSentence();
    const before = await lessonOf('Bài ticket');
    const response = await send('put', `/lessons/${id}`, {
      lesson: {
        ...lessonAbout('printer'),
        sentences: [
          { ...shared, english: 'I need it now.', isForThisLesson },
          ...rest,
        ],
      },
      isReviewed: false,
      updatedAt,
    });
    expect(response.status).toBe(200);
    return { before, after: await lessonOf('Bài ticket') };
  };

  it('stores a sentence once, and rewords it in every lesson that has it', async () => {
    await addWorkPath(app);

    const { before, after } = await reword(false);

    expect(before.sentences[0]).toMatchObject({
      english: 'I need the printer today.',
      lessonCount: 2,
    });
    expect(after.sentences[0]).toEqual({
      ...before.sentences[0],
      english: 'I need it now.',
    });
    // Who has the other lesson open is told that it changed.
    expect(after.updatedAt).not.toBe(before.updatedAt);
  });

  it('rewords a sentence for one lesson alone', async () => {
    await addWorkPath(app);

    const { before, after } = await reword(true);

    expect(after.updatedAt).toBe(before.updatedAt);
    expect(after.sentences[0]).toMatchObject({
      english: 'I need the printer today.',
      lessonCount: 1,
    });
    expect((await lessonOf('Bài printer')).sentences[0].english).toBe(
      'I need it now.',
    );
  });

  it('takes the sentence that is there when one is reworded into it', async () => {
    await addWorkPath(app);
    const { id, updatedAt, sentences } = await lessonOf('Bài printer');
    const [target] = (await lessonOf('Bài ticket')).sentences;

    const response = await send('put', `/lessons/${id}`, {
      lesson: {
        ...lessonAbout('printer'),
        sentences: [{ ...target, id: sentences[0].id }, ...sentences.slice(1)],
      },
      isReviewed: false,
      updatedAt,
    });

    const saved = adminLessonSchema.parse(response.body);
    expect(saved.sentences[0]).toEqual({ ...target, lessonCount: 2 });
  });

  it('deletes the sentences and words nothing has any more', async () => {
    const prisma = app.get(PrismaService);
    await addWorkPath(app, 'draft');
    const { id, topicId } = await idsOf(app, 'Bài ticket');
    const before = await prisma.sentence.count();

    expect((await send('delete', `/lesson/${id}`)).status).toBe(204);
    expect(await prisma.sentence.count()).toBe(before - 4);
    expect((await send('delete', `/topic/${topicId}`)).status).toBe(204);

    expect(await prisma.word.count({ where: { english: 'ticket' } })).toBe(0);
    expect(await prisma.sentence.count()).toBe(before - 5);
  });

  it('refuses a lesson that breaks the rules', async () => {
    await addWorkPath(app);
    const { id, updatedAt } = await lessonOf('Bài printer');

    const response = await send('put', `/lessons/${id}`, {
      lesson: { ...lessonAbout('scanner'), sentences: [] },
      isReviewed: false,
      updatedAt,
    });

    expect(response.status).toBe(400);
  });

  it('puts the lessons of a topic in another order, all of them or none', async () => {
    await addWorkPath(app);
    const { topicId, id: first } = await idsOf(app, 'Bài printer');
    const { id: second } = await idsOf(app, 'Nhập vai lamp');
    const { id: elsewhere } = await idsOf(app, 'Bài ticket');
    const order = (ids: string[]) =>
      send('put', '/order', { level: 'lesson', ids });

    expect((await order([second, first])).status).toBe(204);
    for (const ids of [
      [first],
      [first, elsewhere],
      [first, first],
      [first, second, elsewhere],
    ]) {
      expect((await order(ids)).status).toBe(409);
    }

    const topic = adminTopicSchema.parse(
      (await send('get', `/topics/${topicId}`)).body,
    );
    expect(topic.lessons.map(({ id }) => id)).toEqual([second, first]);
  });

  it('puts stages, topics and paths in another order', async () => {
    await addWorkPath(app);
    await create('/paths', {
      slug: 'new',
      title: 'Mới',
      audience: 'Ai',
      kind: 'extra',
    });
    const { paths } = await tree();
    const [work] = paths;
    const turned = (parts: readonly { id: string }[]) =>
      parts.map(({ id }) => id).reverse();

    for (const [level, ids] of [
      ['path', turned(paths)],
      ['stage', turned(work.stages)],
      ['topic', turned(work.stages[0].topics)],
    ] as const) {
      expect((await send('put', '/order', { level, ids })).status).toBe(204);
    }

    const after = (await tree()).paths;
    expect(after.map(({ slug }) => slug)).toEqual(['new', 'work']);
    expect(after[1].stages.map(({ title }) => title)).toEqual([
      'Chặng hai',
      'Chặng một',
    ]);
    expect(after[1].stages[1].topics.map(({ title }) => title)).toEqual([
      'Đi lại',
      'Bàn làm việc',
    ]);
  });

  it.each([
    ['path', 4],
    ['stage', 3],
    ['topic', 2],
    ['lesson', 1],
  ] as const)('publishes all lessons of a %s', async (level, changed) => {
    await addWorkPath(app, 'draft');
    const { id, topicId, stageId } = await idsOf(app, 'Bài printer');
    const pathId = (await tree()).paths[0].id;
    const ids = { path: pathId, stage: stageId, topic: topicId, lesson: id };
    const publish = () =>
      send('put', '/status', { level, id: ids[level], status: 'published' });

    expect((await publish()).body).toEqual({ changed });
    expect((await publish()).body).toEqual({ changed: 0 });
  });

  it('deletes a draft nobody had, then the parts that are empty', async () => {
    await addWorkPath(app, 'draft');
    const { id, topicId, stageId } = await idsOf(app, 'Bài wallet');

    expect((await send('delete', `/topic/${topicId}`)).status).toBe(409);
    for (const path of [
      `/lesson/${id}`,
      `/topic/${topicId}`,
      `/stage/${stageId}`,
    ]) {
      expect((await send('delete', path)).status).toBe(204);
      expect((await send('delete', path)).status).toBe(404);
    }
    expect((await tree()).paths[0].stages).toHaveLength(1);
  });

  it('does not delete a lesson that is out, or that a User had', async () => {
    await addWorkPath(app);
    const { id } = await idsOf(app, 'Bài wallet');
    const { id: learned, testId } = await idsOf(app, 'Bài ticket');
    const prisma = app.get(PrismaService);
    const { user } = await registerUser(app);
    await prisma.conversation.create({
      data: { userId: user.id, roomName: 'room', ...lessonColumnsOf(testId) },
    });
    expect((await send('delete', `/lesson/${id}`)).status).toBe(409);
    await prisma.catalogLesson.updateMany({ data: { status: 'draft' } });

    expect((await send('delete', `/lesson/${id}`)).status).toBe(204);
    expect((await send('delete', `/lesson/${learned}`)).status).toBe(409);
  });

  describe('import', () => {
    it('says what a file would add and adds nothing, then adds it', async () => {
      const added = { stages: 2, topics: 3, lessons: 4, words: 3 };

      expect(await importFile(workFile(), true)).toEqual({
        problems: [],
        added,
        skippedLessons: 0,
      });
      expect((await tree()).paths).toEqual([]);

      expect((await importFile(workFile())).added).toEqual(added);
      const [path] = (await tree()).paths;
      expect(path.stages[0].topics.map(({ title }) => title)).toEqual([
        'Bàn làm việc',
        'Đi lại',
      ]);
      expect(path.stages[0].topics[0]).toMatchObject({
        reference: 'Quyển 1, bài 1',
        counts: { lessons: 2, published: 0, reviewed: 0 },
      });
    });

    it('adds only what is new, and leaves what an Admin changed', async () => {
      await importFile(workFile());
      await app.get(PrismaService).catalogLesson.updateMany({
        where: { importKey: 'desk-a' },
        data: { title: 'Đã sửa', status: 'published' },
      });
      const file = workFile();
      file.stages[0].topics[0].lessons.push({
        key: 'desk-b',
        ...lessonAbout('chair'),
      });

      expect(await importFile(file)).toEqual({
        problems: [],
        added: { stages: 0, topics: 0, lessons: 1, words: 0 },
        skippedLessons: 4,
      });
      const { topicId } = await idsOf(app, 'Đã sửa');
      const topic = adminTopicSchema.parse(
        (await send('get', `/topics/${topicId}`)).body,
      );
      expect(topic.lessons.map(({ title, status }) => [title, status])).toEqual(
        [
          ['Đã sửa', 'published'],
          ['Nhập vai lamp', 'draft'],
          ['Bài chair', 'draft'],
        ],
      );
    });

    it('adds words to topics that are there, each word stored once', async () => {
      const bare = workFile();
      for (const { topics } of bare.stages) {
        for (const topic of topics) topic.words = [];
      }
      await importFile(bare);
      const file = workFile();
      const [desk, travel] = file.stages[0].topics;
      travel.words.push(desk.words[0]);

      expect((await importFile(file)).added.words).toBe(4);
      expect((await importFile(file)).added.words).toBe(0);

      const prisma = app.get(PrismaService);
      expect(await prisma.word.count()).toBe(3);
      const { topicId } = await idsOf(app, 'Bài ticket');
      const topic = adminTopicSchema.parse(
        (await send('get', `/topics/${topicId}`)).body,
      );
      expect(
        topic.words.map(({ english, topicCount }) => [english, topicCount]),
      ).toEqual([
        ['ticket', 1],
        ['printer', 2],
      ]);
      // The example is the sentence of the lesson, not a copy of it.
      expect(topic.words[1].example).toEqual(
        lessonAbout('printer').sentences[0],
      );
      expect(
        await prisma.sentence.count({
          where: { english: lessonAbout('printer').sentences[0].english },
        }),
      ).toBe(1);
    });

    it('ignores a status or a review the file claims', async () => {
      const file = workFile();
      Object.assign(file.stages[0].topics[0].lessons[0], {
        status: 'published',
        isReviewed: true,
      });

      await importFile(file);

      expect(await lessonOf('Bài printer')).toMatchObject({
        status: 'draft',
        isReviewed: false,
      });
    });

    it('names the lesson that is wrong and adds none', async () => {
      const file = workFile();
      file.stages[1].topics[0].lessons[0].sentences = [];

      const { problems } = await importFile(file);

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('money-a');
      expect(await stored()).toBe(0);
    });

    it('takes the same file twice at once as one', async () => {
      await Promise.all([importFile(workFile()), importFile(workFile())]);

      expect(await stored()).toBe(4);
    });

    it('takes a file far over the limit of other requests, up to its own', async () => {
      const padding = (bytes: number) => ({
        ...workFile(),
        padding: 'x'.repeat(bytes),
      });

      expect((await importFile(padding(1_900_000))).problems).toEqual([]);
      const tooLarge = await send('post', '/import', {
        file: padding(2_200_000),
        isDryRun: true,
      });
      expect(tooLarge.status).toBe(413);
      const elsewhere = await send('post', '/paths', padding(200_000));
      expect(elsewhere.status).toBe(413);
    });
  });
});
