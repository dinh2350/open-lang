import {
  NOTES_RPC_METHOD,
  type NotesChanged,
  notesChangedSchema,
} from '@open-lang/shared';
import { type Room, RpcError } from 'livekit-client';
import { useEffect, useEffectEvent } from 'react';

/**
 * The code of the error the browser answers with when it cannot read a
 * change. LiveKit keeps the codes 1001 to 1999 for its own errors.
 */
export const BAD_NOTES_REQUEST = 2001;

/** The payload as JSON, or undefined when it is not JSON. */
function parsePayload(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    return undefined;
  }
}

/**
 * Lets the tutor tell the browser that it deleted or changed a Note: while
 * this is mounted, the Room answers the Agent's `notesChanged` call by
 * passing the change to `onChange`. It answers "ok", or, when it cannot read
 * the change, an `RpcError` with `BAD_NOTES_REQUEST` and passes nothing on.
 * The error never repeats the payload: it holds the User's Note text.
 *
 * The method is registered when this mounts, before the Room joins, so it is
 * there when the Agent joins, and it is removed when this unmounts: a Room
 * refuses a second registration of one method, and it outlives a
 * Conversation.
 */
export function useNotesRpc(
  room: Room,
  onChange: (change: NotesChanged) => void,
): void {
  const receive = useEffectEvent(onChange);

  useEffect(() => {
    room.registerRpcMethod(NOTES_RPC_METHOD, ({ payload }) => {
      const change = notesChangedSchema.safeParse(parsePayload(payload));
      if (!change.success) {
        return Promise.reject(
          new RpcError(BAD_NOTES_REQUEST, 'The Notes change is not valid'),
        );
      }
      receive(change.data);
      return Promise.resolve('ok');
    });
    return () => {
      room.unregisterRpcMethod(NOTES_RPC_METHOD);
    };
  }, [room]);
}
