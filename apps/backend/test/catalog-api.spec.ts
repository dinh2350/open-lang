import {
  catalogLessonSchema,
  pathListSchema,
  pathOutlineSchema,
  stageSentencesSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signInFirstAdmin } from './support/admins.js';
import { addWorkPath, idsOf } from './support/catalog.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('GET /api/catalog', () => {
  let app: INestApplication<App>;
  let member: string;

  beforeEach(async () => {
    app = await startTestApp();
    member = (await registerUser(app)).authToken;
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  const get = (path: string, authToken = member) =>
    request(app.getHttpServer())
      .get(`/api/catalog/${path}`)
      .auth(authToken, { type: 'bearer' });

  const hide = (title: string) =>
    app.get(PrismaService).catalogLesson.updateMany({
      where: { title },
      data: { status: 'draft' },
    });

  const outline = async () =>
    pathOutlineSchema.parse((await get('paths/work')).body);

  it('lists the paths with something published', async () => {
    await addWorkPath(app);
    await app.get(PrismaService).learningPath.create({
      data: {
        slug: 'empty',
        title: 'Trống',
        audience: 'Ai',
        kind: 'main',
        position: 9,
      },
    });

    const response = await get('paths');

    expect(pathListSchema.parse(response.body).paths).toEqual([
      {
        slug: 'work',
        title: 'Công việc',
        audience: 'Người đi làm',
        kind: 'main',
        topicCount: 3,
        lessonCount: 4,
      },
    ]);
  });

  it('gives a path in the order of its stages, with a test for each topic', async () => {
    await addWorkPath(app);

    const { stages } = await outline();

    expect(stages.map(({ title, support }) => [title, support])).toEqual([
      ['Chặng một', 2],
      ['Chặng hai', 3],
    ]);
    const [desk] = stages[0].topics;
    expect(desk.lessons.map(({ title, kind }) => [title, kind])).toEqual([
      ['Bài printer', 'lesson'],
      ['Nhập vai lamp', 'role_play'],
    ]);
    expect(desk.test).toMatchObject({
      id: `test-${desk.id}`,
      kind: 'test',
      sentenceCount: 4,
      isReviewed: false,
    });
  });

  it('leaves out drafts, and the topics and stages with nothing else', async () => {
    await addWorkPath(app);
    await hide('Bài printer');
    await hide('Bài wallet');

    const { stages, topicCount, lessonCount } = await outline();

    expect(stages).toHaveLength(1);
    expect(stages[0].topics[0].lessons).toHaveLength(1);
    // A role play has no sentences of its own to test.
    expect(stages[0].topics[0].test).toBeUndefined();
    expect([topicCount, lessonCount]).toEqual([2, 2]);
  });

  it('has no path that is all drafts, or unknown', async () => {
    await addWorkPath(app, 'draft');

    expect(pathListSchema.parse((await get('paths')).body).paths).toEqual([]);
    expect((await get('paths/work')).status).toBe(404);
    expect((await get('paths/pirate')).status).toBe(404);
    expect((await get('paths/Not%20A%20Slug')).status).toBe(400);
  });

  it('gives a lesson whole, and the test of a topic', async () => {
    await addWorkPath(app);
    const { id, topicId, testId } = await idsOf(app, 'Nhập vai lamp');

    const rolePlay = catalogLessonSchema.parse(
      (await get(`lessons/${id}`)).body,
    );
    expect(rolePlay).toMatchObject({
      id,
      topicId,
      kind: 'role_play',
      support: 2,
      role: { character: 'a shop owner', scene: 'You sell a lamp.' },
    });
    const test = catalogLessonSchema.parse(
      (await get(`lessons/${testId}`)).body,
    );
    expect(test.title).toBe('Kiểm tra: Bàn làm việc');
    expect(test.sentences[0].english).toBe('I need the printer today.');
    expect(test.sentences).toHaveLength(4);
  });

  it('keeps a draft from Members and lets an Admin try it', async () => {
    await addWorkPath(app);
    await hide('Bài ticket');
    const { id, testId } = await idsOf(app, 'Bài ticket');
    const admin = (await signInFirstAdmin(app)).authToken;

    for (const lessonId of [id, testId]) {
      expect((await get(`lessons/${lessonId}`)).status).toBe(404);
      expect((await get(`lessons/${lessonId}`, admin)).status).toBe(200);
    }
  });

  it('answers an id that is none with 400, and an unknown one with 404', async () => {
    expect((await get('lessons/meetings-progress')).status).toBe(400);
    expect(
      (await get('lessons/0190a5b0-0000-7000-8000-000000000000')).status,
    ).toBe(404);
  });

  it('lists the sentences of the lessons of a stage, without its role plays', async () => {
    await addWorkPath(app);
    await hide('Bài ticket');
    const { stageId } = await idsOf(app, 'Bài printer');

    const response = await get(`stages/${stageId}/sentences`);

    expect(
      stageSentencesSchema
        .parse(response.body)
        .sentences.map(({ english }) => english),
    ).toEqual([
      'I need the printer today.',
      'Where did they put the printer?',
      'My manager bought a printer.',
      'Please clean the printer tonight.',
    ]);
  });

  it('has no sentences for a stage that is all drafts', async () => {
    await addWorkPath(app, 'draft');
    const { stageId } = await idsOf(app, 'Bài printer');

    expect((await get(`stages/${stageId}/sentences`)).status).toBe(404);
  });

  it('refuses a request without an Auth Token', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/catalog/paths',
    );

    expect(response.status).toBe(401);
  });
});
