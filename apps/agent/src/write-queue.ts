import type { BackendClient } from './backend-client.ts';

/**
 * A client whose note writes (`sendNote`, `deleteNote`, `editNote`) reach the
 * backend one at a time, in the order they were called: each waits for the
 * one before it to finish, through all its retries, and only then is sent.
 * Turns and the end marker pass straight through.
 *
 * The backend's queue keeps the order of the jobs it receives, but it cannot
 * undo a late duplicate. The client retries a failed request (3 attempts) and
 * resolves only after the last one, so a write sent while an earlier one
 * still retries could be overtaken by that retry: a `saveNote` retried after
 * a later `deleteNote` of the same Note would bring the Note back. Waiting
 * for the previous write to finish prevents that.
 *
 * One chain serves everything this client is given, so build one for each
 * Conversation.
 */
export function serializeNoteWrites(backend: BackendClient): BackendClient {
  let tail: Promise<void> = Promise.resolve();
  const enqueue = (write: () => Promise<void>): Promise<void> => {
    const result = tail.then(write);
    // The Agent's client never rejects, but a write that did must not stop
    // the ones after it: the chain goes on whatever happens to this one.
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
  return {
    sendTurn: (roomName, turn) => backend.sendTurn(roomName, turn),
    sendEnd: (roomName) => backend.sendEnd(roomName),
    sendNote: (roomName, note) =>
      enqueue(() => backend.sendNote(roomName, note)),
    deleteNote: (roomName, key) =>
      enqueue(() => backend.deleteNote(roomName, key)),
    editNote: (roomName, key, changes) =>
      enqueue(() => backend.editNote(roomName, key, changes)),
  };
}
