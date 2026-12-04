import {
  NOTE_LIMITS,
  type AuthResponse,
  type Note,
  type NoteKey,
} from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConversationsService } from '../src/conversations/conversations.service.js';
import { ingestNote, listNotes } from './support/conversations.js';
import { drainIngestQueue } from './support/ingest-queue.js';
import { startTestApp, stopTestApp, testEnv } from './support/test-app.js';
import { registerUser } from './support/users.js';

const ROOM_NAME = 'room-under-test';

const phrase = (english: string, meaning = 'Một câu nên nhớ.'): Note => ({
  kind: 'phrase',
  english,
  meaning,
  said: null,
});

const keyOf = ({ kind, english }: Note): NoteKey => ({ kind, english });

describe('The Agent routes that delete and change a Note', () => {
  let app: INestApplication<App>;
  let signedIn: AuthResponse;

  beforeEach(async () => {
    app = await startTestApp();
    signedIn = await registerUser(app);
    await app.get(ConversationsService).create(signedIn.user, ROOM_NAME);
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  /** `DELETE` on a room's notes route with `key` as the bearer token, or with no key at all. */
  function deleteNote(
    body: object,
    key: string | null = testEnv.AGENT_API_KEY,
    roomName = ROOM_NAME,
  ) {
    const call = request(app.getHttpServer())
      .delete(`/api/agent/conversations/${roomName}/notes`)
      .send(body);
    return key === null ? call : call.auth(key, { type: 'bearer' });
  }

  /** `PATCH` on a room's notes route with `key` as the bearer token, or with no key at all. */
  function patchNote(
    body: object,
    key: string | null = testEnv.AGENT_API_KEY,
    roomName = ROOM_NAME,
  ) {
    const call = request(app.getHttpServer())
      .patch(`/api/agent/conversations/${roomName}/notes`)
      .send(body);
    return key === null ? call : call.auth(key, { type: 'bearer' });
  }

  const notesOf = () => listNotes(app, signedIn.authToken, ROOM_NAME);

  it('DELETE on the notes route answers 202 and the Note is gone once the queue is drained', async () => {
    const kept = phrase('I finished the report yesterday.');
    const deleted = phrase('Could you share your screen?');
    const alsoKept = phrase('Let us go through the plan.');
    for (const note of [kept, deleted, alsoKept]) {
      await ingestNote(app, ROOM_NAME, note);
    }

    const response = await deleteNote(keyOf(deleted));

    expect(response.status).toBe(202);
    await drainIngestQueue(app);
    expect((await notesOf()).map(({ english }) => english)).toEqual([
      kept.english,
      alsoKept.english,
    ]);
  });

  it('PATCH on the notes route answers 202 and the Note changes in place', async () => {
    const first = phrase('I finished the report yesterday.');
    const changed = phrase('Could you share your screen?');
    const last = phrase('Let us go through the plan.');
    for (const note of [first, changed, last]) {
      await ingestNote(app, ROOM_NAME, note);
    }
    const before = await notesOf();

    const response = await patchNote({
      key: keyOf(changed),
      changes: { meaning: 'Bạn có thể chia sẻ màn hình không?' },
    });

    expect(response.status).toBe(202);
    await drainIngestQueue(app);
    // The same Notes in the same order, with the same ids: only the meaning
    // of the second changed.
    expect(await notesOf()).toEqual([
      before[0],
      { ...before[1], meaning: 'Bạn có thể chia sẻ màn hình không?' },
      before[2],
    ]);
  });

  it.each([
    [
      'a DELETE without english',
      (): Promise<{ status: number }> => deleteNote({ kind: 'phrase' }),
    ],
    [
      'a PATCH with empty changes',
      (): Promise<{ status: number }> =>
        patchNote({
          key: { kind: 'phrase', english: 'I finished the report yesterday.' },
          changes: {},
        }),
    ],
    [
      'a PATCH with a 121-character meaning',
      (): Promise<{ status: number }> =>
        patchNote({
          key: { kind: 'phrase', english: 'I finished the report yesterday.' },
          changes: { meaning: 'x'.repeat(NOTE_LIMITS.meaning + 1) },
        }),
    ],
    [
      'a DELETE with an unknown kind',
      (): Promise<{ status: number }> =>
        deleteNote({
          kind: 'sentence',
          english: 'I finished the report yesterday.',
        }),
    ],
    [
      'a PATCH with an unknown kind',
      (): Promise<{ status: number }> =>
        patchNote({
          key: {
            kind: 'sentence',
            english: 'I finished the report yesterday.',
          },
          changes: { meaning: 'Báo cáo đã xong.' },
        }),
    ],
  ])('answers 400 for %s', async (_name, send) => {
    await ingestNote(
      app,
      ROOM_NAME,
      phrase('I finished the report yesterday.'),
    );
    const before = await notesOf();

    const response = await send();

    expect(response.status).toBe(400);
    await drainIngestQueue(app);
    expect(await notesOf()).toEqual(before);
  });

  it('answers as the Notes route does without the Agent key', async () => {
    const stored = phrase('I finished the report yesterday.');
    await ingestNote(app, ROOM_NAME, stored);
    const before = await notesOf();
    const notesRouteWithoutKey = await request(app.getHttpServer())
      .post(`/api/agent/conversations/${ROOM_NAME}/notes`)
      .send(stored);
    const change = {
      key: keyOf(stored),
      changes: { meaning: 'Báo cáo đã xong.' },
    };
    const calls = [
      deleteNote(keyOf(stored), null),
      deleteNote(keyOf(stored), 'wrong-key'),
      deleteNote(keyOf(stored), signedIn.authToken),
      patchNote(change, null),
      patchNote(change, 'wrong-key'),
      patchNote(change, signedIn.authToken),
    ];

    const statuses = (await Promise.all(calls)).map(({ status }) => status);

    expect(notesRouteWithoutKey.status).toBe(401);
    expect(statuses).toEqual(statuses.map(() => notesRouteWithoutKey.status));
    await drainIngestQueue(app);
    expect(await notesOf()).toEqual(before);
  });

  it('a refused change answers 202 and leaves the Notes as they were', async () => {
    const moved = phrase('I finished the report yesterday.');
    const taken = phrase('Could you share your screen?');
    await ingestNote(app, ROOM_NAME, moved);
    await ingestNote(app, ROOM_NAME, taken);
    const before = await notesOf();

    // The English of `moved` becomes the English of `taken`, in other
    // spelling: a collision.
    const response = await patchNote({
      key: keyOf(moved),
      changes: { english: 'could you share your screen' },
    });

    expect(response.status).toBe(202);
    await drainIngestQueue(app);
    expect(await notesOf()).toEqual(before);
  });

  it('a PATCH then a DELETE in one burst ends with the Note deleted', async () => {
    const rounds = 10;
    for (let round = 1; round <= rounds; round += 1) {
      await ingestNote(
        app,
        ROOM_NAME,
        phrase(`Sentence number ${String(round)}.`),
      );
    }

    // The Agent sends one command at a time, and waits for each answer, but
    // not for the worker: the queue must keep the order.
    for (let round = 1; round <= rounds; round += 1) {
      const edited = `Edited sentence number ${String(round)}.`;
      const patched = await patchNote({
        key: { kind: 'phrase', english: `Sentence number ${String(round)}.` },
        changes: { english: edited },
      });
      const deleted = await deleteNote({ kind: 'phrase', english: edited });
      expect([patched.status, deleted.status]).toEqual([202, 202]);
    }
    await drainIngestQueue(app);

    expect(await notesOf()).toEqual([]);
  });
});
