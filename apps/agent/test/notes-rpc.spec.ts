import { initializeLogger } from '@livekit/agents';
import type { NotesChanged } from '@open-lang/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyNotesChanged } from '../src/notes-rpc.ts';
import type { PanelRoom } from '../src/panel-tool.ts';
import {
  OTHER_AGENT,
  type PerformRpc,
  roomWith,
  USER,
} from './note-change-helpers.ts';

const key = { kind: 'phrase', english: 'Secret English of the Note.' } as const;

const deleted: NotesChanged = { type: 'delete', key };
const edited: NotesChanged = {
  type: 'edit',
  key,
  changes: { meaning: 'Nghĩa bí mật của ghi chú.', said: 'Secret said.' },
};

describe('Telling the User’s browser that a Note changed', () => {
  let logged: string[];

  beforeEach(() => {
    initializeLogger({ pretty: false, level: 'warn' });
    logged = [];
    vi.spyOn(process.stdout, 'write').mockImplementation(
      (chunk: string | Uint8Array) => {
        logged.push(String(chunk));
        return true;
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ['a delete', deleted],
    ['an edit', edited],
  ])('calls notesChanged on the User with %s', async (_name, change) => {
    const { room, performRpc } = roomWith([OTHER_AGENT, USER]);

    await notifyNotesChanged(room, change);

    expect(performRpc).toHaveBeenCalledExactlyOnceWith({
      destinationIdentity: 'user-1',
      method: 'notesChanged',
      payload: JSON.stringify(change),
      responseTimeout: 5000,
    });
    expect(logged).toEqual([]);
  });

  it('resolves and logs a warning with the type and the error when the browser does not answer', async () => {
    const { room } = roomWith(
      [USER],
      vi.fn<PerformRpc>(() => Promise.reject(new Error('Response timeout'))),
    );

    await expect(notifyNotesChanged(room, edited)).resolves.toBeUndefined();

    const warnings = logged.map((line) => JSON.parse(line) as object);
    expect(warnings).toEqual([
      expect.objectContaining({
        type: 'edit',
        error: 'Response timeout',
        msg: 'notesChanged did not reach the User',
      }),
    ]);
  });

  it('resolves and logs a warning when the User is not in the room', async () => {
    const { room, performRpc } = roomWith([OTHER_AGENT]);

    await expect(notifyNotesChanged(room, deleted)).resolves.toBeUndefined();

    expect(performRpc).not.toHaveBeenCalled();
    expect(logged.map((line) => JSON.parse(line) as object)).toEqual([
      expect.objectContaining({
        type: 'delete',
        msg: 'notesChanged found no User to call',
      }),
    ]);
  });

  it('resolves when the Agent has not joined the room', async () => {
    const room: PanelRoom = {
      remoteParticipants: new Map([[USER.identity, USER]]),
    };

    await expect(notifyNotesChanged(room, deleted)).resolves.toBeUndefined();
  });

  it.each([
    [
      'the browser does not answer',
      vi.fn<PerformRpc>(() => Promise.reject(new Error('Response timeout'))),
    ],
    [
      'the call throws at once',
      vi.fn<PerformRpc>(() => {
        throw new Error('Not connected');
      }),
    ],
  ])('never logs the text of a Note when %s', async (_name, performRpc) => {
    const { room } = roomWith([USER], performRpc);

    await notifyNotesChanged(room, edited);
    await notifyNotesChanged(room, deleted);

    expect(logged).not.toHaveLength(0);
    const everything = logged.join('');
    for (const secret of [
      'Secret English',
      'Nghĩa bí mật',
      'Secret said',
      '"key"',
      '"changes"',
    ]) {
      expect(everything).not.toContain(secret);
    }
  });
});
