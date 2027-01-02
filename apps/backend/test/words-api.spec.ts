import {
  adminTopicSchema,
  createdSchema,
  topicWordsSchema,
  type WordDraft,
  wordTopicsSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { signInFirstAdmin } from './support/admins.js';
import { addWorkPath, idsOf, lessonAbout } from './support/catalog.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const UNKNOWN = '0190a5b0-0000-7000-8000-000000000000';

const stapler: WordDraft = {
  english: 'stapler',
  partOfSpeech: 'noun',
  ipa: 'ˈsteɪplər',
  meaning: 'cái dập ghim',
  example: { english: 'Pass me the stapler.', meaning: 'Đưa mình cái ghim.' },
};

describe('words', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: string;
  let member: string;
  let desk: string;
  let travel: string;

  beforeEach(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    admin = (await signInFirstAdmin(app)).authToken;
    member = (await registerUser(app)).authToken;
    await addWorkPath(app);
    desk = (await idsOf(app, 'Bài printer')).topicId;
    travel = (await idsOf(app, 'Bài ticket')).topicId;
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  const call = (
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    body?: object,
    authToken = admin,
  ) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .auth(authToken, { type: 'bearer' })
      .send(body);

  const wordsOf = async (topicId: string) => {
    const response = await call('get', `/admin/catalog/topics/${topicId}`);
    return adminTopicSchema.parse(response.body).words;
  };

  const add = (topicId: string, word: WordDraft = stapler) =>
    call('post', `/admin/words/topics/${topicId}`, word);

  it('lists the topics that have words and something published', async () => {
    const topics = async () => {
      const response = await call('get', '/words/topics', undefined, member);
      expect(response.status).toBe(200);
      return wordTopicsSchema
        .parse(response.body)
        .paths.flatMap(({ stages }) => stages)
        .flatMap((stage) => stage.topics);
    };
    expect(await topics()).toEqual([
      { id: desk, title: 'Bàn làm việc', wordCount: 2 },
      { id: travel, title: 'Đi lại', wordCount: 1 },
    ]);

    await prisma.catalogLesson.updateMany({
      where: { topicId: travel },
      data: { status: 'draft' },
    });
    expect((await topics()).map(({ id }) => id)).toEqual([desk]);
    const hidden = await call(
      'get',
      `/words/topics/${travel}`,
      undefined,
      member,
    );
    expect(hidden.status).toBe(404);
  });

  it('gives a Member the words of a topic with their examples', async () => {
    const response = await call(
      'get',
      `/words/topics/${desk}`,
      undefined,
      member,
    );

    const { title, words } = topicWordsSchema.parse(response.body);
    expect(title).toBe('Bàn làm việc');
    expect(words).toMatchObject([
      {
        english: 'printer',
        ipa: 'ˈprɪntər',
        meaning: 'máy in',
        example: lessonAbout('printer').sentences[0],
      },
      { english: 'lamp', meaning: 'đèn bàn' },
    ]);
    expect(words[1].example).toBeUndefined();
  });

  it('keeps the Admin routes from a Member', async () => {
    for (const [method, path] of [
      ['post', `/admin/words/topics/${desk}`],
      ['put', `/admin/words/${UNKNOWN}`],
      ['delete', `/admin/words/topics/${desk}/${UNKNOWN}`],
    ] as const) {
      expect((await call(method, path, stapler, member)).status).toBe(403);
    }
  });

  it('puts one word in two topics, and a change is seen in both', async () => {
    const first = await add(desk);
    expect(first.status).toBe(201);
    const { id } = createdSchema.parse(first.body);
    expect(createdSchema.parse((await add(travel)).body).id).toBe(id);
    expect((await add(travel)).status).toBe(409);
    expect((await add(UNKNOWN)).status).toBe(404);

    const example = { english: 'The stapler is empty.', meaning: 'Hết ghim.' };
    const saved = await call('put', `/admin/words/${id}`, {
      word: { ...stapler, meaning: 'máy dập ghim', example },
      isReviewed: true,
    });

    expect(saved.status).toBe(204);
    expect((await wordsOf(desk)).at(-1)).toEqual({
      ...stapler,
      id,
      meaning: 'máy dập ghim',
      example,
      isReviewed: true,
      topicCount: 2,
    });
    // The example nothing shows any more is gone.
    expect(
      await prisma.sentence.count({
        where: { english: 'Pass me the stapler.' },
      }),
    ).toBe(0);
  });

  it('changes the example of a word, not the lesson that has the sentence', async () => {
    const [{ id }] = await wordsOf(desk);

    await call('put', `/admin/words/${id}`, {
      word: { ...stapler, english: 'printer' },
      isReviewed: false,
    });

    expect((await wordsOf(desk))[0].example).toEqual(stapler.example);
    expect(
      await prisma.lessonSentence.count({
        where: {
          sentence: { english: lessonAbout('printer').sentences[0].english },
        },
      }),
    ).toBe(1);
  });

  it('refuses to make a word the same as another, and one that is not there', async () => {
    const [{ id }] = await wordsOf(desk);
    await add(desk);
    const save = (wordId: string) =>
      call('put', `/admin/words/${wordId}`, {
        word: stapler,
        isReviewed: false,
      });

    expect((await save(id)).status).toBe(409);
    expect((await save(UNKNOWN)).status).toBe(404);
  });

  it('takes a word out of a topic, and deletes it with the last one', async () => {
    const { id } = createdSchema.parse((await add(desk)).body);
    await add(travel);
    const remove = (topicId: string) =>
      call('delete', `/admin/words/topics/${topicId}/${id}`);

    expect((await remove(desk)).status).toBe(204);
    expect((await remove(desk)).status).toBe(404);
    expect(await prisma.word.count({ where: { id } })).toBe(1);
    expect((await remove(travel)).status).toBe(204);
    expect(await prisma.word.count({ where: { id } })).toBe(0);
    expect(
      await prisma.sentence.count({
        where: { english: 'Pass me the stapler.' },
      }),
    ).toBe(0);
  });
});
