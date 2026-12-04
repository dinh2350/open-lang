import { initializeLogger } from '@livekit/agents';
import type { Note, NoteKey, TurnIngest } from '@open-lang/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type BackendClient,
  createBackendClient,
  trackPendingSends,
} from '../src/backend-client.ts';
import { serializeNoteWrites } from '../src/write-queue.ts';
import {
  type FakeBackend,
  startFakeBackend,
  TEST_AGENT_API_KEY as AGENT_API_KEY,
} from './fake-backend.ts';

const ROOM = 'conversation-123';
const NOTES = `/api/agent/conversations/${ROOM}/notes`;
const TURNS = `/api/agent/conversations/${ROOM}/turns`;
const END = `/api/agent/conversations/${ROOM}/end`;

const note: Note = {
  kind: 'phrase',
  english: 'Could you say that again?',
  meaning: 'Bạn nói lại được không?',
  said: null,
};
const key: NoteKey = { kind: note.kind, english: note.english };

const turn: TurnIngest = {
  itemId: 'item_1',
  role: 'agent',
  text: "Morning! Let's start the standup.",
  startedAt: '2026-11-23T09:00:00.000Z',
  endedAt: '2026-11-23T09:00:03.500Z',
};

describe('serializeNoteWrites', () => {
  let backend: FakeBackend | undefined;

  beforeEach(() => {
    initializeLogger({ pretty: false, level: 'error' });
  });

  afterEach(async () => {
    await backend?.close();
    backend = undefined;
  });

  function clientOf(fake: FakeBackend, retryDelayMs = 1): BackendClient {
    return createBackendClient({
      backendUrl: fake.url,
      agentApiKey: AGENT_API_KEY,
      retryDelayMs,
    });
  }

  it('serializeNoteWrites keeps the order of the calls', async () => {
    backend = await startFakeBackend([], { responseDelayMs: 20 });
    const client = serializeNoteWrites(clientOf(backend));

    await Promise.all([
      client.sendNote(ROOM, note),
      client.editNote(ROOM, key, { meaning: 'Nói lại giúp mình.' }),
      client.deleteNote(ROOM, key),
    ]);

    expect(backend.requests.map(({ method }) => method)).toEqual([
      'POST',
      'PATCH',
      'DELETE',
    ]);
    // Each write is received only once the one before it is answered.
    expect(backend.events).toEqual([
      `received ${NOTES}`,
      `answered ${NOTES}`,
      `received ${NOTES}`,
      `answered ${NOTES}`,
      `received ${NOTES}`,
      `answered ${NOTES}`,
    ]);
  });

  it('lets a turn through while a note write is slow', async () => {
    backend = await startFakeBackend([], { responseDelayMs: 100 });
    const client = serializeNoteWrites(clientOf(backend));

    const noteWrite = client.sendNote(ROOM, note);
    await client.sendTurn(ROOM, turn);
    await noteWrite;

    // Both reached the backend before either was answered, in whichever order.
    expect(backend.events.slice(0, 2)).toEqual(
      expect.arrayContaining([`received ${NOTES}`, `received ${TURNS}`]),
    );
  });

  it('lets the end marker through while a note write is slow', async () => {
    backend = await startFakeBackend([], { responseDelayMs: 100 });
    const client = serializeNoteWrites(clientOf(backend));

    const noteWrite = client.sendNote(ROOM, note);
    await client.sendEnd(ROOM);
    await noteWrite;

    // Both reached the backend before either was answered, in whichever order.
    expect(backend.events.slice(0, 2)).toEqual(
      expect.arrayContaining([`received ${NOTES}`, `received ${END}`]),
    );
  });

  it('waits for the retries of one write before it sends the next', async () => {
    // The Note is saved on its third attempt: a retry of it must not land
    // after the delete that follows, or the Note would come back.
    backend = await startFakeBackend([503, 503]);
    const client = serializeNoteWrites(clientOf(backend));

    await Promise.all([
      client.sendNote(ROOM, note),
      client.deleteNote(ROOM, key),
    ]);

    expect(backend.requests.map(({ method, body }) => [method, body])).toEqual([
      ['POST', note],
      ['POST', note],
      ['POST', note],
      ['DELETE', key],
    ]);
    const received = backend.events
      .map((event, index) => ({ event, index }))
      .filter(({ event }) => event.startsWith('received'));
    const answered = backend.events
      .map((event, index) => ({ event, index }))
      .filter(({ event }) => event.startsWith('answered'));
    expect(received).toHaveLength(4);
    expect(answered).toHaveLength(4);
    // The second write is received only after the first one's last answer.
    expect(received[3]?.index).toBeGreaterThan(answered[2]?.index ?? Infinity);
  });

  it('goes on to the next write when a write fails every attempt', async () => {
    backend = await startFakeBackend([503, 503, 503]);
    const client = serializeNoteWrites(clientOf(backend));

    const first = client.sendNote(ROOM, note);
    const second = client.deleteNote(ROOM, key);

    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();
    expect(backend.requests.map(({ method }) => method)).toEqual([
      'POST',
      'POST',
      'POST',
      'DELETE',
    ]);
    // The write that gave up was answered three times before the next began.
    expect(backend.events).toEqual(
      Array.from({ length: 4 }, () => [
        `received ${NOTES}`,
        `answered ${NOTES}`,
      ]).flat(),
    );
  });

  it('goes on to the next write when a write rejects', async () => {
    // The Agent's client never rejects, but one that did must not make the
    // writes after it vanish.
    const sent: string[] = [];
    const nothing = () => Promise.resolve();
    const client = serializeNoteWrites({
      sendTurn: nothing,
      sendEnd: nothing,
      editNote: nothing,
      sendNote: () => Promise.reject(new Error('refused')),
      deleteNote: () => {
        sent.push('delete');
        return Promise.resolve();
      },
    });

    await expect(client.sendNote(ROOM, note)).rejects.toThrow('refused');
    await client.deleteNote(ROOM, key);

    expect(sent).toEqual(['delete']);
  });

  it('trackPendingSends(serializeNoteWrites(client)).settled() waits for the queued writes', async () => {
    backend = await startFakeBackend([], { responseDelayMs: 30 });
    const tracked = trackPendingSends(serializeNoteWrites(clientOf(backend)));

    void tracked.client.sendNote(ROOM, note);
    void tracked.client.editNote(ROOM, key, { meaning: 'Nói lại giúp mình.' });
    void tracked.client.deleteNote(ROOM, key);
    await tracked.settled();

    // All three, the ones still waiting their turn included, are answered.
    expect(
      backend.events.filter((event) => event.startsWith('answered')),
    ).toHaveLength(3);
    expect(backend.requests.map(({ method }) => method)).toEqual([
      'POST',
      'PATCH',
      'DELETE',
    ]);
  });
});
