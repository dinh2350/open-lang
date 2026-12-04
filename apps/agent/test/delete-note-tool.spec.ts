import { voice } from '@livekit/agents';
import { NOTE_LIMITS, type NoteKey } from '@open-lang/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackendClient } from '../src/backend-client.ts';
import { createBackendClient } from '../src/backend-client.ts';
import { createDeleteNoteTool } from '../src/delete-note-tool.ts';
import type { PanelRoom } from '../src/panel-tool.ts';
import {
  type FakeBackend,
  startFakeBackend,
  TEST_AGENT_API_KEY,
} from './fake-backend.ts';
import {
  OTHER_AGENT,
  type PerformRpc,
  roomWith,
  tutorSession,
  USER,
} from './note-change-helpers.ts';

const ROOM = 'conversation-delete';
const NOTES_URL = `/api/agent/conversations/${ROOM}/notes`;
const INPUT = 'Mình biết từ này rồi.';

const key: NoteKey = { kind: 'word', english: 'homepage' };

describe('The deleteNote tool, called by the model', () => {
  let backend: FakeBackend | undefined;
  let session: voice.AgentSession | undefined;

  afterEach(async () => {
    await session?.close();
    session = undefined;
    await backend?.close();
    backend = undefined;
  });

  function clientOf(fake: FakeBackend): BackendClient {
    return createBackendClient({
      backendUrl: fake.url,
      agentApiKey: TEST_AGENT_API_KEY,
      retryDelayMs: 1,
    });
  }

  /** A tutor whose model answers the User's input with a call of deleteNote. */
  async function tutorDeleting(
    fake: FakeBackend,
    room: PanelRoom,
    args: Record<string, unknown>,
  ): Promise<voice.testing.RunResult> {
    session = await tutorSession(
      [
        createDeleteNoteTool({
          backend: clientOf(fake),
          room,
          roomName: ROOM,
        }),
      ],
      [{ input: INPUT, toolCalls: [{ name: 'deleteNote', args }] }],
    );
    return session.run({ userInput: INPUT }).wait();
  }

  function notesSentTo(fake: FakeBackend) {
    return fake.requests.filter(({ url }) => url === NOTES_URL);
  }

  /** The tool does not wait for the backend: its request arrives a moment later. */
  async function deletesReceivedBy(fake: FakeBackend) {
    await vi.waitFor(() => {
      expect(notesSentTo(fake)).not.toHaveLength(0);
    });
    return notesSentTo(fake);
  }

  it('sends the HTTP call and the RPC', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorDeleting(backend, room, key);

    result.expect.containsFunctionCall({ name: 'deleteNote', args: key });
    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await deletesReceivedBy(backend)).toEqual([
      expect.objectContaining({
        method: 'DELETE',
        authorization: `Bearer ${TEST_AGENT_API_KEY}`,
        body: key,
      }),
    ]);
    expect(performRpc).toHaveBeenCalledExactlyOnceWith({
      destinationIdentity: 'user-1',
      method: 'notesChanged',
      payload: JSON.stringify({ type: 'delete', key }),
      responseTimeout: 5000,
    });
  });

  it('sends the key the Note is found by and nothing else', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    await tutorDeleting(backend, room, { ...key, id: 'note-7', extra: true });

    const [request] = await deletesReceivedBy(backend);
    expect(request.body).toStrictEqual(key);
    expect(performRpc).toHaveBeenCalledOnce();
    expect(JSON.parse(performRpc.mock.calls[0]?.[0].payload ?? '')).toEqual({
      type: 'delete',
      key,
    });
  });

  it('starts the HTTP call before the RPC, both before it returns', async () => {
    // The HTTP call goes first so that it joins the ordered chain of the
    // Conversation's note writes before anything else can.
    const calls: string[] = [];
    const unused = vi.fn(() => Promise.resolve());
    const recordingBackend: BackendClient = {
      sendTurn: unused,
      sendNote: unused,
      editNote: unused,
      sendEnd: unused,
      deleteNote: () => {
        calls.push('http');
        return Promise.resolve();
      },
    };
    const { room } = roomWith(
      [USER],
      vi.fn<PerformRpc>(() => {
        calls.push('rpc');
        return Promise.resolve('ok');
      }),
    );
    session = await tutorSession(
      [
        createDeleteNoteTool({
          backend: recordingBackend,
          room,
          roomName: ROOM,
        }),
      ],
      [{ input: INPUT, toolCalls: [{ name: 'deleteNote', args: key }] }],
    );

    const result = await session.run({ userInput: INPUT }).wait();

    result.expect.containsFunctionCallOutput({ isError: false });
    expect(calls).toEqual(['http', 'rpc']);
  });

  it('refuses an English over the limit, sending nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorDeleting(backend, room, {
      ...key,
      english: 'a'.repeat(NOTE_LIMITS.english + 1),
    });

    result.expect.containsFunctionCallOutput({ isError: true });
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it('refuses a blank English, naming the field', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorDeleting(backend, room, {
      ...key,
      english: '',
    });

    const output = result.expect
      .containsFunctionCallOutput({ isError: true })
      .event().item.output;
    expect(output).toMatch(/^The note was not changed: english/);
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it('refuses a kind it does not know, sending nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorDeleting(backend, room, {
      ...key,
      kind: 'idiom',
    });

    result.expect.containsFunctionCallOutput({ isError: true });
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it('still sends the HTTP call when the browser does not answer', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith(
      [USER],
      vi.fn<PerformRpc>(() => Promise.reject(new Error('Response timeout'))),
    );

    const result = await tutorDeleting(backend, room, key);

    expect(performRpc).toHaveBeenCalledOnce();
    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await deletesReceivedBy(backend)).toEqual([
      expect.objectContaining({ method: 'DELETE', body: key }),
    ]);
  });

  it('still sends the HTTP call when the User is not in the room', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([OTHER_AGENT]);

    const result = await tutorDeleting(backend, room, key);

    expect(performRpc).not.toHaveBeenCalled();
    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await deletesReceivedBy(backend)).toEqual([
      expect.objectContaining({ method: 'DELETE', body: key }),
    ]);
  });

  it('returns without waiting for the browser or the backend', async () => {
    // A browser that never answers and a backend that answers in 3 s: if the
    // tool waited for either, the call's output would come last, or never.
    backend = await startFakeBackend([], { responseDelayMs: 3000 });
    const { room, performRpc } = roomWith(
      [USER],
      vi.fn<PerformRpc>(() => new Promise<string>(() => undefined)),
    );

    const result = await tutorDeleting(backend, room, key);

    result.expect.containsFunctionCallOutput({ isError: false });
    expect(performRpc).toHaveBeenCalledOnce();
    await deletesReceivedBy(backend);
    expect(backend.events).not.toContain(`answered ${NOTES_URL}`);
  });

  it('returns nothing, so the model speaks in the same turn', async () => {
    backend = await startFakeBackend();
    const { room } = roomWith([USER]);

    const result = await tutorDeleting(backend, room, key);

    const output = result.expect
      .containsFunctionCallOutput({ isError: false })
      .event().item.output;
    expect(output).toBe('');
  });
});
