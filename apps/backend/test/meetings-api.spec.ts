import { randomUUID } from 'node:crypto';
import {
  askMeetingResponseSchema,
  type AuthResponse,
  interpreterAccessSchema,
  type MeetingDetail,
  meetingDetailSchema,
  type MeetingKind,
  type MeetingLine,
  meetingListSchema,
  type MeetingSummary,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeInterpreter, INTERPRETER } from '../src/meetings/interpreter.js';
import {
  FakeMinutesWriter,
  MINUTES_WRITER,
  MinutesWriterError,
} from '../src/meetings/minutes-writer.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

const lineOf = (overrides: Partial<MeetingLine> = {}): MeetingLine => ({
  id: randomUUID(),
  speaker: 'me',
  original: 'Chào anh.',
  translated: 'Hello.',
  startedAt: '2027-01-01T02:00:00.000Z',
  ...overrides,
});

describe('/api/meetings', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;
  let grace: AuthResponse;
  const writer = new FakeMinutesWriter();
  const interpreter = new FakeInterpreter();

  beforeEach(async () => {
    app = await startTestApp({}, (builder) =>
      builder
        .overrideProvider(MINUTES_WRITER)
        .useValue(writer)
        .overrideProvider(INTERPRETER)
        .useValue(interpreter),
    );
    ada = await registerUser(app, 'ada@example.test');
    grace = await registerUser(app, 'grace@example.test');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  const call = (who: AuthResponse, method: Method, path = '', body?: object) =>
    request(app.getHttpServer())
      [method](`/api/meetings${path}`)
      .auth(who.authToken, { type: 'bearer' })
      .send(body);

  const prepare = async (
    title = 'Báo giá',
    kind: MeetingKind = 'notes',
  ): Promise<string> => {
    const response = await call(ada, 'post', '', {
      kind,
      title,
      language: 'en',
      context: 'Khách Mỹ',
      terms: 'Linh Nguyen',
    });
    expect(response.status).toBe(201);
    return (response.body as MeetingSummary).id;
  };

  const read = async (id: string): Promise<MeetingDetail> => {
    const response = await call(ada, 'get', `/${id}`);
    expect(response.status).toBe(200);
    return meetingDetailSchema.parse(response.body);
  };

  const save = (id: string, lines: MeetingLine[]) =>
    call(ada, 'put', `/${id}/lines`, { lines });

  /** Ends the Meeting and waits until its minutes are no longer being written. */
  const end = async (id: string): Promise<MeetingDetail> => {
    expect((await call(ada, 'post', `/${id}/end`)).status).toBe(202);
    return settled(id);
  };

  const settled = (id: string): Promise<MeetingDetail> =>
    vi.waitFor(async () => {
      const meeting = await read(id);
      expect(meeting.minutesStatus).not.toBe('generating');
      return meeting;
    });

  it('lists the Meetings newest first, and what interprets them', async () => {
    await prepare('Một');
    await prepare('Hai');

    const { interpreter: kind, meetings } = meetingListSchema.parse(
      (await call(ada, 'get')).body,
    );

    expect(kind).toBe('fake');
    expect(meetings.map(({ title }) => title)).toEqual(['Hai', 'Một']);
    expect(meetings[0]).toMatchObject({ endedAt: null, minutesStatus: null });
  });

  it('takes a Meeting of no kind for one to take notes of', async () => {
    const response = await call(ada, 'post', '', {
      title: 'Cũ',
      language: 'en',
    });

    expect(response.body).toMatchObject({ kind: 'notes' });
  });

  it('ends an interpreted talk without minutes, and writes them when asked', async () => {
    const id = await prepare('Phiên dịch', 'interpret');
    await save(id, [lineOf()]);

    expect(await end(id)).toMatchObject({
      kind: 'interpret',
      endedAt: expect.any(String) as string,
      minutesStatus: null,
    });

    expect((await call(ada, 'post', `/${id}/minutes`)).status).toBe(202);
    expect(await settled(id)).toMatchObject({ minutesStatus: 'ready' });
  });

  it('lists no interpreted talk in which nothing was said', async () => {
    await prepare('Trống', 'interpret');
    const id = await prepare('Có lời', 'interpret');
    await save(id, [lineOf()]);
    await prepare('Cuộc họp');

    const { meetings } = meetingListSchema.parse((await call(ada, 'get')).body);

    expect(meetings.map(({ title }) => title)).toEqual(['Cuộc họp', 'Có lời']);
  });

  it('opens the interpreter with what was prepared', async () => {
    const access = vi.spyOn(interpreter, 'access');
    const id = await prepare();

    const response = await call(ada, 'post', `/${id}/interpreter`);

    expect(response.status).toBe(201);
    expect(interpreterAccessSchema.parse(response.body)).toEqual({
      kind: 'fake',
    });
    expect(access).toHaveBeenCalledWith({
      language: 'en',
      context: 'Khách Mỹ',
      terms: 'Linh Nguyen',
    });
  });

  it('says 502 when the interpreter cannot be opened', async () => {
    vi.spyOn(interpreter, 'access').mockRejectedValue(new Error('down'));
    const id = await prepare();

    expect((await call(ada, 'post', `/${id}/interpreter`)).status).toBe(502);
  });

  it('keeps the lines in the order they were said, each over its earlier self', async () => {
    const id = await prepare();
    const late = lineOf({ startedAt: '2027-01-01T02:00:09.000Z' });
    const early = lineOf({ speaker: 'them', original: 'Hi' });
    await save(id, [late, early]);

    const grown = { ...late, original: 'Chào anh John.' };
    expect((await save(id, [grown])).status).toBe(204);

    expect((await read(id)).lines).toEqual([early, grown]);
  });

  it('stops at 3000 lines', async () => {
    const id = await prepare();
    await app.get(PrismaService).meetingLine.createMany({
      data: Array.from({ length: 3000 }, () => ({
        meetingId: id,
        ...lineOf(),
      })),
    });

    expect((await save(id, [lineOf()])).status).toBe(409);
  });

  it('writes the minutes once the Meeting ends', async () => {
    const write = vi.spyOn(writer, 'write');
    const id = await prepare();
    const line = lineOf();
    await save(id, [line]);
    await call(ada, 'patch', `/${id}`, { notes: 'hỏi giá' });

    const meeting = await end(id);

    expect(meeting.endedAt).not.toBeNull();
    expect(meeting.minutesStatus).toBe('ready');
    expect(meeting.minutes?.decisions).toEqual([
      { text: 'Quyết định thử nghiệm.', lineId: line.id },
    ]);
    expect(write).toHaveBeenCalledOnce();
    expect(write.mock.calls[0]?.[0]).toMatchObject({
      title: 'Báo giá',
      notes: 'hỏi giá',
    });
  });

  it('takes no more lines and opens no interpreter after the end', async () => {
    const id = await prepare();
    await end(id);

    expect((await save(id, [lineOf()])).status).toBe(409);
    expect((await call(ada, 'post', `/${id}/interpreter`)).status).toBe(409);
  });

  it('asks no model about a Meeting in which nothing was said', async () => {
    const write = vi.spyOn(writer, 'write');

    const meeting = await end(await prepare());

    expect(meeting.minutes?.summary).toBe('');
    expect(write).not.toHaveBeenCalled();
  });

  it('can write the minutes again after a failure, and only then', async () => {
    const write = vi
      .spyOn(writer, 'write')
      .mockRejectedValueOnce(new MinutesWriterError('down'));
    const id = await prepare();
    await save(id, [lineOf()]);
    expect((await call(ada, 'post', `/${id}/minutes`)).status).toBe(409);

    expect((await end(id)).minutesStatus).toBe('failed');
    expect((await call(ada, 'post', `/${id}/minutes`)).status).toBe(202);
    expect((await settled(id)).minutesStatus).toBe('ready');
    await call(ada, 'post', `/${id}/minutes`);

    expect(write).toHaveBeenCalledTimes(2);
  });

  it('starts minutes again that were lost while being written', async () => {
    const id = await prepare();
    await end(id);
    const lost = (minutesStartedAt: Date) =>
      app.get(PrismaService).meeting.update({
        where: { id },
        data: { minutesStatus: 'generating', minutesStartedAt },
      });

    await lost(new Date());
    await call(ada, 'post', `/${id}/minutes`);
    expect((await read(id)).minutesStatus).toBe('generating');

    await lost(new Date(Date.now() - 121_000));
    await call(ada, 'post', `/${id}/minutes`);
    expect((await settled(id)).minutesStatus).toBe('ready');
  });

  it('ticks a task off once and back on', async () => {
    const id = await prepare();
    await save(id, [lineOf()]);
    await end(id);
    const before = (await settled(id)).openTasks;
    const tick = (taskId: string, done: boolean) =>
      call(ada, 'patch', `/${id}/tasks/${taskId}`, { done });

    await tick('task-1', true);
    expect((await tick('task-1', true)).status).toBe(204);
    expect((await read(id)).doneTasks).toEqual(['task-1']);
    expect((await read(id)).openTasks).toBe(before - 1);
    await tick('task-1', false);
    expect((await read(id)).doneTasks).toEqual([]);
    expect((await tick('task-9', true)).status).toBe(404);
  });

  it('answers a question about the Meeting, or says 502', async () => {
    const id = await prepare();
    const ask = () => call(ada, 'post', `/${id}/ask`, { question: 'Giá?' });

    expect(askMeetingResponseSchema.parse((await ask()).body).answer).toBe(
      'Trả lời thử: Giá?',
    );
    vi.spyOn(writer, 'answer').mockRejectedValue(
      new MinutesWriterError('down'),
    );
    expect((await ask()).status).toBe(502);
  });

  it('deletes a Meeting with everything in it', async () => {
    const id = await prepare();
    await save(id, [lineOf()]);

    expect((await call(ada, 'delete', `/${id}`)).status).toBe(204);

    expect((await call(ada, 'get', `/${id}`)).status).toBe(404);
    expect(
      await app.get(PrismaService).meetingLine.count({
        where: { meetingId: id },
      }),
    ).toBe(0);
  });

  it("keeps one User's Meetings from another on every route", async () => {
    const id = await prepare();
    const routes: [Method, string, object?][] = [
      ['get', ''],
      ['delete', ''],
      ['patch', '', { notes: 'x' }],
      ['post', '/interpreter'],
      ['put', '/lines', { lines: [lineOf()] }],
      ['post', '/end'],
      ['post', '/minutes'],
      ['patch', '/tasks/task-1', { done: true }],
      ['post', '/ask', { question: 'Giá?' }],
    ];

    for (const [method, path, body] of routes) {
      const { status } = await call(grace, method, `/${id}${path}`, body);
      expect(status, `${method} ${path}`).toBe(404);
    }
    expect(
      meetingListSchema.parse((await call(grace, 'get')).body).meetings,
    ).toEqual([]);
    expect((await read(id)).notes).toBe('');
  });

  it('needs a signed-in User and an id that is one', async () => {
    const response = await request(app.getHttpServer()).get('/api/meetings');

    expect(response.status).toBe(401);
    expect((await call(ada, 'get', '/nope')).status).toBe(400);
  });
});

describe('/api/meetings with MEETING_PROVIDER unset', () => {
  it('says Meetings are off, and opens no interpreter', async () => {
    const app = await startTestApp();
    try {
      const { authToken } = await registerUser(app);
      const server = () => request(app.getHttpServer());
      const list = await server()
        .get('/api/meetings')
        .auth(authToken, { type: 'bearer' });
      const created = await server()
        .post('/api/meetings')
        .auth(authToken, { type: 'bearer' })
        .send({ title: 'Báo giá', language: 'en' });
      const { id } = created.body as MeetingSummary;
      const opened = await server()
        .post(`/api/meetings/${id}/interpreter`)
        .auth(authToken, { type: 'bearer' });

      expect(meetingListSchema.parse(list.body).interpreter).toBe('off');
      expect(opened.status).toBe(503);
    } finally {
      await stopTestApp(app);
    }
  });
});
