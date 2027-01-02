import { type AuthResponse, lessonProgressListSchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ConversationsService } from '../src/conversations/conversations.service.js';
import { addWorkPath, idsOf, lessonAbout } from './support/catalog.js';
import { at, ingestTurn } from './support/conversations.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const lesson = lessonAbout('printer');
const [first, second, third] = lesson.sentences.map(({ english }) => english);

describe('GET /api/learner/lessons', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;
  let grace: AuthResponse;
  let ids: Awaited<ReturnType<typeof idsOf>>;

  beforeEach(async () => {
    app = await startTestApp();
    ada = await registerUser(app, 'ada@example.test');
    grace = await registerUser(app, 'grace@example.test');
    await addWorkPath(app);
    ids = await idsOf(app, lesson.title);
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  async function conversation(
    room: string,
    turns: readonly (readonly ['agent' | 'user', string])[],
    {
      user = ada.user,
      mode = 'lesson' as const,
      lessonId = ids.id,
      seconds = 0,
    }: {
      user?: AuthResponse['user'];
      mode?: 'lesson' | 'review';
      lessonId?: string;
      /** How long it lasts at least. */
      seconds?: number;
    } = {},
  ): Promise<void> {
    await app.get(ConversationsService).create(user, room, mode, lessonId);
    // Sent last first: the order is that of their times, not of arrival.
    for (const [index, [role, text]] of [...turns.entries()].reverse()) {
      await ingestTurn(app, room, {
        itemId: `item-${String(index)}`,
        role,
        text,
        startedAt: at(index * 10),
        endedAt: at(Math.max(index * 10 + 5, seconds)),
      });
    }
  }

  /** The day of the Conversation in the room, as the milestones give it. */
  async function dayOf(room: string): Promise<string> {
    const { createdAt } = await app
      .get(PrismaService)
      .conversation.findUniqueOrThrow({ where: { roomName: room } });
    return createdAt.toISOString();
  }

  /** What the progress says of the lesson, whatever was said of it. */
  const ofLesson = () => ({
    lessonId: ids.id,
    kind: 'lesson',
    title: lesson.title,
    pathSlug: 'work',
    topicId: ids.topicId,
    sentenceCount: 4,
  });

  async function progressOf(authToken: string) {
    const response = await request(app.getHttpServer())
      .get('/api/learner/lessons')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return lessonProgressListSchema.parse(response.body).lessons;
  }

  it('adds up what the User said alone over the sittings of a lesson', async () => {
    await conversation('room-1', [
      ['agent', 'Bạn nói sao?'],
      ['user', first],
      ['agent', `Nói theo mình: ${second}`],
      ['user', second],
    ]);
    expect(await progressOf(ada.authToken)).toEqual([
      { ...ofLesson(), said: [first] },
    ]);

    await conversation('room-2', [
      ['agent', 'Nhắc lại câu hôm trước nhé.'],
      ['user', second],
    ]);
    expect(await progressOf(ada.authToken)).toEqual([
      { ...ofLesson(), said: [first, second] },
    ]);
  });

  it('counts a lesson as learned after three minutes, whatever was said', async () => {
    await conversation('room-short', [['user', 'Hi']], { seconds: 179 });
    expect(await progressOf(ada.authToken)).toEqual([]);

    await conversation('room-long', [['user', 'Hi']], { seconds: 180 });
    await conversation('room-later', [['user', 'Hi']], { seconds: 180 });

    expect(await progressOf(ada.authToken)).toEqual([
      { ...ofLesson(), said: [], learnedAt: await dayOf('room-long') },
    ]);
  });

  it('counts a lesson as mastered on the day enough was said alone', async () => {
    await conversation('room-1', [['user', `${first} ${second}`]]);
    await conversation('room-2', [['user', third]]);
    await conversation('room-3', [['user', third]]);

    expect(await progressOf(ada.authToken)).toEqual([
      {
        ...ofLesson(),
        said: [first, second, third],
        masteredAt: await dayOf('room-2'),
      },
    ]);
  });

  it('does not count a topic test as learned for the time spent on it', async () => {
    await conversation('room-test', [['user', 'Hi']], {
      lessonId: ids.testId,
      seconds: 200,
    });

    expect(await progressOf(ada.authToken)).toEqual([]);
  });

  it('keeps what was reached once the Conversations no longer show it', async () => {
    await conversation('room-1', [['user', `${first} ${second} ${third}`]], {
      seconds: 200,
    });
    const day = await dayOf('room-1');
    await progressOf(ada.authToken);
    await app.get(PrismaService).conversation.deleteMany();

    const kept = [{ ...ofLesson(), said: [], learnedAt: day, masteredAt: day }];
    expect(await progressOf(ada.authToken)).toEqual(kept);
    expect(await progressOf(ada.authToken)).toEqual(kept);
    expect(await progressOf(grace.authToken)).toEqual([]);
  });

  it('holds nothing of another User or of a review', async () => {
    await conversation('room-grace', [['user', first]], { user: grace.user });
    await conversation('room-review', [['user', first]], { mode: 'review' });

    expect(await progressOf(ada.authToken)).toEqual([]);
  });

  it('measures a Conversation again when a Turn comes late', async () => {
    await conversation('room-1', [['user', first]]);
    const prisma = app.get(PrismaService);
    const roomName = 'room-1';
    await prisma.conversation.update({
      where: { roomName },
      data: { endedAt: new Date() },
    });
    await progressOf(ada.authToken);
    const measured = () =>
      prisma.conversation.findUniqueOrThrow({ where: { roomName } });
    expect(await measured()).toMatchObject({
      measuredAt: expect.any(Date) as Date,
      durationSeconds: 5,
      userTurns: 1,
      spokenSeconds: 5,
    });

    await ingestTurn(app, roomName, {
      itemId: 'late',
      role: 'user',
      text: second,
      startedAt: at(20),
      endedAt: at(24),
    });

    expect((await measured()).measuredAt).toBeNull();
    const [{ said }] = await progressOf(ada.authToken);
    expect(said).toEqual([first, second]);
    expect(await measured()).toMatchObject({ durationSeconds: 24 });
  });

  it('keeps what was said when an Admin rewords the sentence', async () => {
    await conversation('room-1', [['user', first]]);
    const prisma = app.get(PrismaService);
    await prisma.conversation.updateMany({ data: { endedAt: new Date() } });
    await progressOf(ada.authToken);
    await prisma.sentence.updateMany({
      where: { english: first },
      data: { english: 'I need that printer.' },
    });

    const [{ said }] = await progressOf(ada.authToken);

    expect(said).toEqual(['I need that printer.']);
  });

  it('keeps that a topic test was passed', async () => {
    const topic = await app.get(PrismaService).sentence.findMany({
      where: { lessons: { some: { lessonId: ids.id } } },
    });
    await conversation(
      'room-test',
      [['user', topic.map(({ english }) => english).join(' ')]],
      { lessonId: ids.testId },
    );
    const day = await dayOf('room-test');
    await progressOf(ada.authToken);
    await app.get(PrismaService).conversation.deleteMany();

    expect(await progressOf(ada.authToken)).toMatchObject([
      { lessonId: ids.testId, kind: 'test', said: [], masteredAt: day },
    ]);
  });

  it('follows the order of the catalog, and leaves out a hidden lesson', async () => {
    const { id: ticket } = await idsOf(app, 'Bài ticket');
    await conversation('room-1', [['user', 'I need the ticket today.']], {
      lessonId: ticket,
    });
    await conversation('room-2', [['user', `${first} ${second}`]], {
      lessonId: ids.testId,
    });
    await conversation('room-3', [['user', first]]);
    const had = async () =>
      (await progressOf(ada.authToken)).map(({ lessonId }) => lessonId);

    expect(await had()).toEqual([ids.id, ids.testId, ticket]);

    await app.get(PrismaService).catalogLesson.updateMany({
      where: { id: ids.id },
      data: { status: 'draft' },
    });
    expect(await had()).toEqual([ticket]);
  });

  it('refuses a request without an Auth Token', async () => {
    const response = await request(app.getHttpServer()).get(
      '/api/learner/lessons',
    );

    expect(response.status).toBe(401);
  });
});
