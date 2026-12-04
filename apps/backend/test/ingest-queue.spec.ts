import { randomUUID } from 'node:crypto';
import type { AuthResponse, IngestJob, Note } from '@open-lang/shared';
import { Logger, type INestApplication } from '@nestjs/common';
import { Queue } from 'bullmq';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationsService } from '../src/conversations/conversations.service.js';
import {
  INGEST_QUEUE_NAME,
  INGEST_TRIES,
  IngestQueue,
} from '../src/conversations/ingest-queue.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { listNotes } from './support/conversations.js';
import { drainIngestQueue, ingestQueueOf } from './support/ingest-queue.js';
import { startTestApp, stopTestApp, testEnv } from './support/test-app.js';
import { registerUser } from './support/users.js';

const ROOM_NAME = 'room-under-test';

const note = (overrides: Readonly<Partial<Note>> = {}): Note => ({
  kind: 'phrase',
  english: 'I finished the report yesterday.',
  meaning: 'Tôi đã hoàn thành báo cáo hôm qua.',
  said: null,
  ...overrides,
});

const keyOf = ({ kind, english }: Note) => ({ kind, english });

const saveNote = (saved: Note, roomName = ROOM_NAME): IngestJob => ({
  type: 'saveNote',
  roomName,
  note: saved,
});

describe('The ingest queue and its worker', () => {
  let app: INestApplication<App>;
  let signedIn: AuthResponse;

  beforeEach(async () => {
    app = await startTestApp();
    signedIn = await registerUser(app);
    await app.get(ConversationsService).create(signedIn.user, ROOM_NAME);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  /** Adds the jobs in order, as the routes do. */
  async function add(...jobs: IngestJob[]): Promise<void> {
    for (const job of jobs) await app.get(IngestQueue).add(job);
  }

  const storedNotes = () =>
    app.get(PrismaService).note.findMany({ orderBy: { createdAt: 'asc' } });

  /**
   * Makes `recordNote` reject with the error `fails` gives for a Note; it
   * stores the Notes `fails` gives null for, as usual.
   */
  function failRecordNote(
    fails: (roomName: string, saved: Note) => Error | null,
  ) {
    const service = app.get(ConversationsService);
    const recordNote = service.recordNote.bind(service);
    return vi
      .spyOn(service, 'recordNote')
      .mockImplementation((roomName, saved) => {
        const error = fails(roomName, saved);
        return error === null
          ? recordNote(roomName, saved)
          : Promise.reject(error);
      });
  }

  /** Every message the app's Nest loggers were given while the test ran. */
  function captureLogs(): () => string[] {
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
      (level) => vi.spyOn(Logger.prototype, level),
    );
    return () =>
      spies.flatMap((spy) =>
        spy.mock.calls.map((call) => call.map(String).join(' ')),
      );
  }

  it('runs a saveNote job through the worker and stores the Note', async () => {
    await add(saveNote(note()));
    await drainIngestQueue(app);

    expect(await listNotes(app, signedIn.authToken, ROOM_NAME)).toMatchObject([
      {
        kind: 'phrase',
        english: 'I finished the report yesterday.',
        meaning: 'Tôi đã hoàn thành báo cáo hôm qua.',
        said: null,
      },
    ]);
  });

  it('runs jobs in the order they were added', async () => {
    const saved = note();

    await add(
      saveNote(saved),
      {
        type: 'editNote',
        roomName: ROOM_NAME,
        key: keyOf(saved),
        changes: { meaning: 'Báo cáo đã xong.' },
      },
      { type: 'deleteNote', roomName: ROOM_NAME, key: keyOf(saved) },
    );
    await drainIngestQueue(app);

    // In any other order, a Note would be left.
    expect(await storedNotes()).toEqual([]);
  });

  it('a burst of save, edit and delete ends with the Note deleted', async () => {
    for (let round = 1; round <= 20; round += 1) {
      const saved = note({ english: `Sentence number ${String(round)}.` });
      const edited = `Edited sentence number ${String(round)}.`;
      await add(
        saveNote(saved),
        {
          type: 'editNote',
          roomName: ROOM_NAME,
          key: keyOf(saved),
          changes: { english: edited },
        },
        {
          type: 'deleteNote',
          roomName: ROOM_NAME,
          key: { kind: saved.kind, english: edited },
        },
      );
    }
    await drainIngestQueue(app);

    expect(await storedNotes()).toEqual([]);
  });

  it('runs the end job after the Note jobs', async () => {
    const recordNote = vi.spyOn(ConversationsService.prototype, 'recordNote');
    const recordEnd = vi.spyOn(ConversationsService.prototype, 'recordEnd');

    await add(
      saveNote(note({ english: 'First sentence.' })),
      saveNote(note({ english: 'Second sentence.' })),
      { type: 'end', roomName: ROOM_NAME },
    );
    await drainIngestQueue(app);

    expect(recordNote).toHaveBeenCalledTimes(2);
    expect(recordEnd).toHaveBeenCalledOnce();
    const lastNote = Math.max(...recordNote.mock.invocationCallOrder);
    expect(recordEnd.mock.invocationCallOrder[0]).toBeGreaterThan(lastNote);
    const conversation = await app
      .get(PrismaService)
      .conversation.findUniqueOrThrow({
        where: { roomName: ROOM_NAME },
        select: { endedAt: true },
      });
    expect(conversation.endedAt).not.toBeNull();
    expect((await storedNotes()).map(({ english }) => english)).toEqual([
      'First sentence.',
      'Second sentence.',
    ]);
  });

  it('runs the same job twice without changing the result', async () => {
    const saved = note();
    const remove: IngestJob = {
      type: 'deleteNote',
      roomName: ROOM_NAME,
      key: { kind: 'word', english: 'deadline' },
    };

    await add(
      saveNote(note({ kind: 'word', english: 'deadline' })),
      saveNote(saved),
      saveNote(saved),
      remove,
      remove,
    );
    await drainIngestQueue(app);

    expect(await storedNotes()).toMatchObject([
      { kind: 'phrase', english: 'I finished the report yesterday.' },
    ]);
  });

  it('drops a job for an unknown room and runs the next job', async () => {
    await add(saveNote(note(), 'no-such-room'), saveNote(note()));
    await drainIngestQueue(app);

    expect(await storedNotes()).toHaveLength(1);
    expect(await ingestQueueOf(app).getJobCounts('failed')).toEqual({
      failed: 0,
    });
  });

  it('drops a job that breaks the contract and runs the next job', async () => {
    const queue = ingestQueueOf(app);

    await queue.add('saveNote', {
      type: 'editNote',
      roomName: ROOM_NAME,
      key: keyOf(note()),
      // No change at all.
      changes: {},
    });
    await add(saveNote(note()));
    await drainIngestQueue(app);

    expect(await storedNotes()).toHaveLength(1);
    expect(await queue.getJobCounts('failed')).toEqual({ failed: 0 });
  });

  it('retries a transient failure in place and keeps the order', async () => {
    const recordNote = vi
      .spyOn(ConversationsService.prototype, 'recordNote')
      .mockRejectedValueOnce(new Error('Postgres went away'));

    await add(saveNote(note()), {
      type: 'deleteNote',
      roomName: ROOM_NAME,
      key: keyOf(note()),
    });
    await drainIngestQueue(app);

    expect(recordNote).toHaveBeenCalledTimes(2);
    // The delete ran after the retried save, not before it.
    expect(await storedNotes()).toEqual([]);
  });

  it('keeps a job that fails every try as failed and runs the next job', async () => {
    const recordNote = failRecordNote((_roomName, saved) =>
      saved.english === 'Broken.' ? new Error('Postgres went away') : null,
    );

    await add(saveNote(note({ english: 'Broken.' })), saveNote(note()));
    await drainIngestQueue(app);

    expect(
      recordNote.mock.calls.filter(([, saved]) => saved.english === 'Broken.'),
    ).toHaveLength(INGEST_TRIES);
    expect(await ingestQueueOf(app).getJobCounts('failed')).toEqual({
      failed: 1,
    });
    expect(await storedNotes()).toMatchObject([
      { english: 'I finished the report yesterday.' },
    ]);
  });

  it('logs a refused job and runs the next', async () => {
    const first = note({ english: 'First sentence.' });
    const second = note({ english: 'Second sentence.' });
    await add(saveNote(first), saveNote(second));
    await drainIngestQueue(app);
    const logs = captureLogs();

    await add(
      {
        type: 'editNote',
        roomName: ROOM_NAME,
        key: keyOf(first),
        changes: { english: second.english },
      },
      { type: 'deleteNote', roomName: ROOM_NAME, key: keyOf(second) },
    );
    await drainIngestQueue(app);

    expect(logs()).toContainEqual(
      expect.stringMatching(new RegExp(`editNote.*${ROOM_NAME}.*collision`)),
    );
    expect((await storedNotes()).map(({ english }) => english)).toEqual([
      'First sentence.',
    ]);
  });

  it('logs the room and the job type, never the text of a Note', async () => {
    const secret = note({
      kind: 'correction',
      english: 'Secret English sentence.',
      meaning: 'Nghĩa bí mật.',
      said: 'Secret said sentence.',
    });
    const texts = [secret.english, secret.meaning, secret.said ?? ''];
    const logs = captureLogs();
    failRecordNote((roomName, saved) =>
      // A database error that echoes what it was asked to write.
      roomName === 'room-that-fails'
        ? new Error(`Invalid data: ${JSON.stringify(saved)}`)
        : null,
    );
    await app
      .get(ConversationsService)
      .create(signedIn.user, 'room-that-fails');

    await add(
      saveNote(secret),
      {
        type: 'editNote',
        roomName: ROOM_NAME,
        key: keyOf(secret),
        changes: { meaning: 'Nghĩa bí mật khác.' },
      },
      saveNote(secret, 'room-that-fails'),
      saveNote(secret, 'no-such-room'),
      { type: 'deleteNote', roomName: ROOM_NAME, key: keyOf(secret) },
    );
    await ingestQueueOf(app).add('saveNote', {
      ...saveNote(secret),
      note: { ...secret, said: null },
    });
    await drainIngestQueue(app);

    const messages = logs();
    expect(messages).toContainEqual(
      expect.stringMatching(new RegExp(`saveNote.*${ROOM_NAME}`)),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/saveNote.*room-that-fails/),
    );
    for (const text of [...texts, 'Nghĩa bí mật khác.']) {
      expect(messages.filter((message) => message.includes(text))).toEqual([]);
    }
  });

  it('runs jobs added while no worker was running', async () => {
    const prefix = `test-${randomUUID()}`;
    const queue = new Queue(INGEST_QUEUE_NAME, {
      connection: { url: testEnv.REDIS_URL },
      prefix,
    });
    try {
      const jobs = [
        saveNote(note({ english: 'First sentence.' })),
        saveNote(note({ english: 'Second sentence.' })),
        saveNote(note({ english: 'Third sentence.' })),
      ];
      for (const job of jobs) await queue.add(job.type, job);
    } finally {
      await queue.close();
    }

    const later = await startTestApp({ INGEST_QUEUE_PREFIX: prefix });
    try {
      await drainIngestQueue(later);
    } finally {
      await later.close();
    }

    expect(
      (await listNotes(app, signedIn.authToken, ROOM_NAME)).map(
        ({ english }) => english,
      ),
    ).toEqual(['First sentence.', 'Second sentence.', 'Third sentence.']);
  });

  it('answers 503 within 3 seconds when Redis cannot be reached', async () => {
    const offline = await startTestApp({ REDIS_URL: 'redis://127.0.0.1:1' });
    try {
      const started = Date.now();
      const response = await request(offline.getHttpServer())
        .post(`/api/agent/conversations/${ROOM_NAME}/notes`)
        .auth(testEnv.AGENT_API_KEY, { type: 'bearer' })
        .send(note());

      expect(response.status).toBe(503);
      expect(Date.now() - started).toBeLessThan(3000);
    } finally {
      await offline.close();
    }
  });
});
