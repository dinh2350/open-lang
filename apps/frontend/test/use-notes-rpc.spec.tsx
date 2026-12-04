import type { NotesChanged } from '@open-lang/shared';
import { renderHook } from '@testing-library/react';
import { RpcError } from 'livekit-client';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useNotesRpc } from '@/conversation/use-notes-rpc';
import { createUnconnectedRoom } from './unconnected-room';

const METHOD = 'notesChanged';

/** The hook in a Room that the Agent can call. */
function renderNotesRpc() {
  const liveKit = createUnconnectedRoom();
  const onChange = vi.fn<(change: NotesChanged) => void>();
  const view = renderHook(
    ({ onNotesChanged }) => {
      useNotesRpc(liveKit.room, onNotesChanged);
    },
    { initialProps: { onNotesChanged: onChange } },
  );
  return { liveKit, onChange, ...view };
}

describe('useNotesRpc', () => {
  it('registers notesChanged while mounted and removes it when unmounted', () => {
    const { liveKit, unmount } = renderNotesRpc();

    expect(liveKit.rpcMethods()).toEqual([METHOD]);

    unmount();

    expect(liveKit.rpcMethods()).toEqual([]);
  });

  it('registers notesChanged once in strict mode', () => {
    const liveKit = createUnconnectedRoom();

    const { unmount } = renderHook(
      () => {
        useNotesRpc(liveKit.room, vi.fn());
      },
      { wrapper: StrictMode },
    );

    expect(liveKit.rpcMethods()).toEqual([METHOD]);
    unmount();
    expect(liveKit.rpcMethods()).toEqual([]);
  });

  it.each<[string, NotesChanged]>([
    [
      'an edit',
      {
        type: 'edit',
        key: { kind: 'word', english: 'run by' },
        changes: { english: 'run it by', meaning: 'Hỏi ý' },
      },
    ],
    [
      'a move to Sửa lỗi',
      {
        type: 'edit',
        key: { kind: 'phrase', english: 'See you soon.' },
        changes: { kind: 'correction', said: 'See you soon' },
      },
    ],
    [
      'a delete',
      { type: 'delete', key: { kind: 'missed', english: 'Hold on a sec.' } },
    ],
  ])('answers ok and passes %s on', async (_name, change) => {
    const { liveKit, onChange } = renderNotesRpc();

    await expect(
      liveKit.agentCalls(METHOD, JSON.stringify(change)),
    ).resolves.toBe('ok');

    expect(onChange).toHaveBeenCalledExactlyOnceWith(change);
  });

  it('passes the change on to the latest callback without registering again', async () => {
    const { liveKit, onChange, rerender } = renderNotesRpc();
    const latest = vi.fn<(change: NotesChanged) => void>();
    rerender({ onNotesChanged: latest });
    const change: NotesChanged = {
      type: 'delete',
      key: { kind: 'word', english: 'run by' },
    };

    await liveKit.agentCalls(METHOD, JSON.stringify(change));

    expect(liveKit.rpcMethods()).toEqual([METHOD]);
    expect(latest).toHaveBeenCalledExactlyOnceWith(change);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each<[string, string]>([
    ['is not JSON', 'delete the word run by'],
    ['is empty', ''],
    ['is JSON of another shape', JSON.stringify({ panel: 'notes' })],
    ['is not an object', JSON.stringify(['delete'])],
    [
      'is an edit that changes nothing',
      JSON.stringify({
        type: 'edit',
        key: { kind: 'word', english: 'run by' },
        changes: {},
      }),
    ],
    [
      'is an edit without a key',
      JSON.stringify({ type: 'edit', changes: { meaning: 'Hỏi ý' } }),
    ],
    [
      'is a delete of a Note of a kind that does not exist',
      JSON.stringify({
        type: 'delete',
        key: { kind: 'idiom', english: 'run by' },
      }),
    ],
    [
      'is another kind of change',
      JSON.stringify({
        type: 'rename',
        key: { kind: 'word', english: 'run by' },
      }),
    ],
  ])(
    'answers an RpcError 2001 and passes nothing on for a payload that %s',
    async (_name, payload) => {
      const { liveKit, onChange } = renderNotesRpc();

      const answer = liveKit.agentCalls(METHOD, payload);

      await expect(answer).rejects.toBeInstanceOf(RpcError);
      await expect(answer).rejects.toMatchObject({ code: 2001 });
      expect(onChange).not.toHaveBeenCalled();
    },
  );
});
