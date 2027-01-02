import {
  type AuthResponse,
  practiceResponseSchema,
  userLessonListSchema,
  userLessonSchema,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LearnerService } from '../src/learner/learner.service.js';
import {
  FakeLessonWriter,
  LESSON_WRITER,
  LessonWriterError,
} from '../src/learner/lesson-writer.js';
import { lessonColumnsOf } from '../src/conversations/lesson-columns.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { endedConversation } from './support/learner.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const THREE_TURNS = ['One.', 'Two.', 'Three.'].map((text) => ({
  role: 'user' as const,
  text,
}));

describe('/api/learner/practice', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let ada: AuthResponse;
  let rooms = 0;
  const writer = new FakeLessonWriter();

  beforeEach(async () => {
    app = await startTestApp({}, (builder) =>
      builder.overrideProvider(LESSON_WRITER).useValue(writer),
    );
    prisma = app.get(PrismaService);
    ada = await registerUser(app, 'ada@example.test');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  /** One Conversation `days` ago with a mistake of each of these groups. */
  async function mistaken(
    days: number,
    groups: readonly string[] = ['tense'],
    { user } = ada,
  ): Promise<void> {
    rooms += 1;
    const room = `mistaken-${String(rooms)}`;
    await endedConversation(app, user, { room, at: daysAgo(days), notes: [] });
    const { id } = await prisma.conversation.findUniqueOrThrow({
      where: { roomName: room },
    });
    await prisma.mistake.createMany({
      data: groups.map((group) => ({
        userId: user.id,
        conversationId: id,
        group,
        said: `${group} ${String(days)}`,
        english: `${group} ${String(days)} fixed`,
        meaning: 'vì sao',
        at: daysAgo(days),
      })),
    });
  }

  const suggestionOf = async ({ authToken } = ada) => {
    const response = await request(app.getHttpServer())
      .get('/api/learner/practice')
      .auth(authToken, { type: 'bearer' });
    expect(response.status).toBe(200);
    return practiceResponseSchema.parse(response.body).suggestion;
  };

  const practise = (group: string, { authToken } = ada) =>
    request(app.getHttpServer())
      .post('/api/learner/practice')
      .auth(authToken, { type: 'bearer' })
      .send({ group });

  /** Has the practice lesson, saying `turns`, and takes it in. */
  async function hadPractice(
    id: string,
    turns: readonly { role: 'user'; text: string }[],
  ): Promise<void> {
    rooms += 1;
    const room = `practice-${String(rooms)}`;
    await endedConversation(app, ada.user, {
      room,
      at: new Date(),
      notes: [],
      turns,
    });
    await prisma.conversation.update({
      where: { roomName: room },
      data: lessonColumnsOf(id),
    });
    await app.get(LearnerService).processPending(ada.user.id);
  }

  it('suggests nothing before a mistake came back in three Conversations', async () => {
    await mistaken(3, ['tense', 'article']);
    await mistaken(2, ['tense', 'plural']);

    expect(await suggestionOf()).toBeNull();
  });

  it('suggests the group in most Conversations, with the latest examples', async () => {
    for (const days of [4, 3, 2]) await mistaken(days, ['tense', 'article']);
    await mistaken(1, ['tense']);

    expect(await suggestionOf()).toEqual({
      group: 'tense',
      conversations: 4,
      examples: [
        { said: 'tense 1', english: 'tense 1 fixed' },
        { said: 'tense 2', english: 'tense 2 fixed' },
      ],
    });
  });

  it('forgets mistakes older than 30 days', async () => {
    for (const days of [31, 3, 2]) await mistaken(days);

    expect(await suggestionOf()).toBeNull();
  });

  it("keeps one User's mistakes from another", async () => {
    const grace = await registerUser(app, 'grace@example.test');
    for (const days of [3, 2, 1]) await mistaken(days);

    expect(await suggestionOf(grace)).toBeNull();
    expect((await practise('tense', grace)).status).toBe(404);
  });

  it('writes a lesson on the group, once, that the User can start', async () => {
    const write = vi.spyOn(writer, 'write');
    for (const days of [3, 2, 1]) await mistaken(days);

    const first = await practise('tense');
    const second = await practise('tense');

    expect(first.status).toBe(201);
    const lesson = userLessonSchema.parse(first.body);
    expect(lesson.title).toBe('Học riêng: Thì của động từ');
    expect(userLessonSchema.parse(second.body).id).toBe(lesson.id);
    expect(write).toHaveBeenCalledExactlyOnceWith({
      goal: '',
      weak: [],
      practice: {
        group: 'tense',
        mistakes: [1, 2, 3].map((days) => ({
          said: `tense ${String(days)}`,
          english: `tense ${String(days)} fixed`,
        })),
      },
    });
    const listed = await request(app.getHttpServer())
      .get('/api/lessons/mine')
      .auth(ada.authToken, { type: 'bearer' });
    expect(
      userLessonListSchema.parse(listed.body).lessons.map(({ id }) => id),
    ).toEqual([lesson.id]);
  });

  it('starts counting again once the practice was had', async () => {
    for (const days of [3, 2, 1]) await mistaken(days);
    const { id } = userLessonSchema.parse((await practise('tense')).body);

    await hadPractice(id, THREE_TURNS.slice(1));
    expect(await suggestionOf()).not.toBeNull();

    await hadPractice(id, THREE_TURNS);
    expect(await suggestionOf()).toBeNull();
  });

  it('replaces the practice of a group once it was had', async () => {
    for (const days of [3, 2, 1]) await mistaken(days);
    const { id } = userLessonSchema.parse((await practise('tense')).body);
    await hadPractice(id, THREE_TURNS);
    await prisma.mistake.updateMany({ data: { practisedAt: null } });

    const next = userLessonSchema.parse((await practise('tense')).body);

    expect(next.id).not.toBe(id);
    expect(await prisma.userLesson.count()).toBe(1);
  });

  it('does not take the room of a lesson the User asks for', async () => {
    for (const days of [3, 2, 1]) await mistaken(days);
    await practise('tense');
    await prisma.userLesson.createMany({
      data: Array.from({ length: 19 }, () => ({
        userId: ada.user.id,
        content: {
          title: 'a',
          goal: 'a',
          sentences: ['a', 'b', 'c'].map((english) => ({
            english,
            meaning: 'a',
          })),
          tasks: ['a', 'b'],
        },
      })),
    });

    const response = await request(app.getHttpServer())
      .post('/api/lessons/mine')
      .auth(ada.authToken, { type: 'bearer' })
      .send({});

    expect(response.status).toBe(201);
  });

  it('says so when the lesson could not be written, and keeps nothing', async () => {
    vi.spyOn(writer, 'write').mockRejectedValue(new LessonWriterError('down'));
    for (const days of [3, 2, 1]) await mistaken(days);

    expect((await practise('tense')).status).toBe(502);

    expect(await prisma.userLesson.count()).toBe(0);
  });

  it('refuses a group it does not know', async () => {
    expect((await practise('spelling')).status).toBe(400);
  });

  it('needs a signed-in User', async () => {
    expect(
      (await request(app.getHttpServer()).get('/api/learner/practice')).status,
    ).toBe(401);
  });
});
