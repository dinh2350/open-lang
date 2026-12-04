import { voice } from '@livekit/agents';
import { NOTE_LIMITS, type NoteKey } from '@open-lang/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackendClient } from '../src/backend-client.ts';
import { createBackendClient } from '../src/backend-client.ts';
import { createEditNoteTool } from '../src/edit-note-tool.ts';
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

const ROOM = 'conversation-edit';
const NOTES_URL = `/api/agent/conversations/${ROOM}/notes`;
const INPUT = 'Sửa nghĩa của từ đó giúp mình.';

const key: NoteKey = { kind: 'word', english: 'homepage' };

/** The arguments of editNote that change nothing: every new field is null. */
const nothingToChange = {
  ...key,
  newKind: null,
  newEnglish: null,
  newMeaning: null,
  newSaid: null,
};

describe('The editNote tool, called by the model', () => {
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

  /** A tutor whose model answers the User's input with a call of editNote. */
  async function tutorEditing(
    fake: FakeBackend,
    room: PanelRoom,
    args: Record<string, unknown>,
  ): Promise<voice.testing.RunResult> {
    session = await tutorSession(
      [createEditNoteTool({ backend: clientOf(fake), room, roomName: ROOM })],
      [{ input: INPUT, toolCalls: [{ name: 'editNote', args }] }],
    );
    return session.run({ userInput: INPUT }).wait();
  }

  function notesSentTo(fake: FakeBackend) {
    return fake.requests.filter(({ url }) => url === NOTES_URL);
  }

  /** The tool does not wait for the backend: its request arrives a moment later. */
  async function editsReceivedBy(fake: FakeBackend) {
    await vi.waitFor(() => {
      expect(notesSentTo(fake)).not.toHaveLength(0);
    });
    return notesSentTo(fake);
  }

  it('sends a PATCH and the RPC with only the fields to change', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);
    const args = { ...nothingToChange, newMeaning: 'Trang chủ của website.' };

    const result = await tutorEditing(backend, room, args);

    result.expect.containsFunctionCall({ name: 'editNote', args });
    result.expect.containsFunctionCallOutput({ isError: false });
    const changes = { meaning: 'Trang chủ của website.' };
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({
        method: 'PATCH',
        authorization: `Bearer ${TEST_AGENT_API_KEY}`,
        body: { key, changes },
      }),
    ]);
    expect(performRpc).toHaveBeenCalledExactlyOnceWith({
      destinationIdentity: 'user-1',
      method: 'notesChanged',
      payload: JSON.stringify({ type: 'edit', key, changes }),
      responseTimeout: 5000,
    });
  });

  it('sends every field the model changes, and only those', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    await tutorEditing(backend, room, {
      ...key,
      newKind: 'correction',
      newEnglish: 'home page',
      newMeaning: null,
      newSaid: 'homepage',
    });

    const changes = {
      kind: 'correction',
      english: 'home page',
      said: 'homepage',
    };
    const [request] = await editsReceivedBy(backend);
    expect(request.body).toStrictEqual({ key, changes });
    expect(JSON.parse(performRpc.mock.calls[0]?.[0].payload ?? '')).toEqual({
      type: 'edit',
      key,
      changes,
    });
  });

  it('sends the key the Note is found by and nothing else', async () => {
    backend = await startFakeBackend();
    const { room } = roomWith([USER]);

    await tutorEditing(backend, room, {
      ...nothingToChange,
      id: 'note-7',
      newMeaning: 'Trang chủ.',
    });

    const [request] = await editsReceivedBy(backend);
    expect(request.body).toStrictEqual({
      key,
      changes: { meaning: 'Trang chủ.' },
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
      deleteNote: unused,
      sendEnd: unused,
      editNote: () => {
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
        createEditNoteTool({
          backend: recordingBackend,
          room,
          roomName: ROOM,
        }),
      ],
      [
        {
          input: INPUT,
          toolCalls: [
            {
              name: 'editNote',
              args: { ...nothingToChange, newMeaning: 'Trang chủ.' },
            },
          ],
        },
      ],
    );

    const result = await session.run({ userInput: INPUT }).wait();

    result.expect.containsFunctionCallOutput({ isError: false });
    expect(calls).toEqual(['http', 'rpc']);
  });

  it('refuses an edit that changes nothing, sending nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, nothingToChange);

    const output = result.expect
      .containsFunctionCallOutput({ isError: true })
      .event().item.output;
    expect(output).toMatch(/^The note was not changed: /);
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it('refuses a change that breaks the contract, sending nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newEnglish: 'a'.repeat(NOTE_LIMITS.english + 1),
    });

    result.expect.containsFunctionCallOutput({ isError: true });
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it('treats a blank new field as leave it', async () => {
    // Models often send "" for what should be null: a Note field cannot be
    // empty, so a blank one is no change, as for saveNote's `said`.
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newEnglish: 'x',
      newMeaning: '',
      newSaid: '   ',
    });

    result.expect.containsFunctionCallOutput({ isError: false });
    const changes = { english: 'x' };
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({ method: 'PATCH', body: { key, changes } }),
    ]);
    expect(performRpc).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        payload: JSON.stringify({ type: 'edit', key, changes }),
      }),
    );
  });

  it('refuses an edit whose new fields are all blank, as an edit that changes nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newEnglish: '',
      newMeaning: ' ',
      newSaid: '\n',
    });

    const output = result.expect
      .containsFunctionCallOutput({ isError: true })
      .event().item.output;
    expect(output).toMatch(
      /^The note was not changed: changes: A change needs at least one field/,
    );
    expect(output).not.toContain(key.english);
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it.each([
    ['no newSaid', null],
    ['a blank newSaid', '  '],
  ])(
    'refuses a move to a correction without what the User said: %s',
    async (_name, newSaid) => {
      // The backend would refuse it too, but the tools do not wait, so the
      // model would hear success and tell the User that the note changed.
      backend = await startFakeBackend();
      const { room, performRpc } = roomWith([USER]);

      const result = await tutorEditing(backend, room, {
        ...nothingToChange,
        newKind: 'correction',
        newSaid,
      });

      const output = result.expect
        .containsFunctionCallOutput({ isError: true })
        .event().item.output;
      expect(output).toMatch(
        /^The note was not changed: newSaid: A move to a correction needs what the User said/,
      );
      // It tells the model what to do, and never names the Note.
      expect(output).toMatch(/ask the User/i);
      expect(output).not.toContain(key.english);
      expect(performRpc).not.toHaveBeenCalled();
      expect(backend.requests).toEqual([]);
    },
  );

  it('accepts a move to a correction with what the User said', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newKind: 'correction',
      newSaid: 'home page',
    });

    result.expect.containsFunctionCallOutput({ isError: false });
    const changes = { kind: 'correction', said: 'home page' };
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({ method: 'PATCH', body: { key, changes } }),
    ]);
    expect(performRpc).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        payload: JSON.stringify({ type: 'edit', key, changes }),
      }),
    );
  });

  it('accepts newKind correction without newSaid on a note that is a correction already', async () => {
    backend = await startFakeBackend();
    const { room } = roomWith([USER]);
    const correction: NoteKey = {
      kind: 'correction',
      english: 'Yesterday I fixed the bug.',
    };

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      ...correction,
      newKind: 'correction',
      newMeaning: 'Quá khứ của fix là fixed.',
    });

    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({
        method: 'PATCH',
        body: {
          key: correction,
          changes: {
            kind: 'correction',
            meaning: 'Quá khứ của fix là fixed.',
          },
        },
      }),
    ]);
  });

  it('accepts a change of the meaning of a correction without newSaid', async () => {
    backend = await startFakeBackend();
    const { room } = roomWith([USER]);
    const correction: NoteKey = {
      kind: 'correction',
      english: 'Yesterday I fixed the bug.',
    };

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      ...correction,
      newMeaning: 'Quá khứ của fix là fixed.',
    });

    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({
        body: {
          key: correction,
          changes: { meaning: 'Quá khứ của fix là fixed.' },
        },
      }),
    ]);
  });

  it('refuses a blank English for the key, sending nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      english: '',
      newMeaning: 'Trang chủ.',
    });

    const output = result.expect
      .containsFunctionCallOutput({ isError: true })
      .event().item.output;
    expect(output).toMatch(/^The note was not changed: english: /);
    expect(performRpc).not.toHaveBeenCalled();
    expect(backend.requests).toEqual([]);
  });

  it('refuses a kind it does not know, sending nothing', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newKind: 'idiom',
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

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newMeaning: 'Trang chủ.',
    });

    expect(performRpc).toHaveBeenCalledOnce();
    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({ method: 'PATCH' }),
    ]);
  });

  it('still sends the HTTP call when the User is not in the room', async () => {
    backend = await startFakeBackend();
    const { room, performRpc } = roomWith([OTHER_AGENT]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newMeaning: 'Trang chủ.',
    });

    expect(performRpc).not.toHaveBeenCalled();
    result.expect.containsFunctionCallOutput({ isError: false });
    expect(await editsReceivedBy(backend)).toEqual([
      expect.objectContaining({ method: 'PATCH' }),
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

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newMeaning: 'Trang chủ.',
    });

    result.expect.containsFunctionCallOutput({ isError: false });
    expect(performRpc).toHaveBeenCalledOnce();
    await editsReceivedBy(backend);
    expect(backend.events).not.toContain(`answered ${NOTES_URL}`);
  });

  it('returns nothing, so the model speaks in the same turn', async () => {
    backend = await startFakeBackend();
    const { room } = roomWith([USER]);

    const result = await tutorEditing(backend, room, {
      ...nothingToChange,
      newMeaning: 'Trang chủ.',
    });

    const output = result.expect
      .containsFunctionCallOutput({ isError: false })
      .event().item.output;
    expect(output).toBe('');
  });
});
