import {
  PANEL_RPC_METHOD,
  type PanelRequest,
  panelRequestSchema,
} from '@open-lang/shared';
import { type Room, RpcError } from 'livekit-client';
import { useEffect, useEffectEvent } from 'react';
import type { PanelId } from './use-side-panel';

/**
 * The code of the error the browser answers with when it cannot read a
 * request. LiveKit keeps the codes 1001 to 1999 for its own errors.
 */
export const BAD_PANEL_REQUEST = 2001;

/** What a request does to the side panel. */
interface PanelActions {
  readonly show: (panel: PanelId) => void;
  readonly close: () => void;
}

/** The payload as JSON, or undefined when it is not JSON. */
function parsePayload(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    return undefined;
  }
}

/**
 * Lets the tutor show and hide the side panel: while this is mounted, the
 * Room answers the Agent's `setPanel` call by opening the panel it names, or
 * closing it. It answers "ok", or, when it cannot read the request, an
 * `RpcError` with `BAD_PANEL_REQUEST` and leaves the panel as it is.
 *
 * The method is registered when this mounts, before the Room joins, so it is
 * there when the Agent joins, and it is removed when this unmounts: a Room
 * refuses a second registration of one method, and it outlives a
 * Conversation.
 */
export function usePanelRpc(room: Room, actions: PanelActions): void {
  const apply = useEffectEvent((request: PanelRequest) => {
    if (request.panel === 'closed') {
      actions.close();
    } else {
      actions.show(request.panel);
    }
  });

  useEffect(() => {
    room.registerRpcMethod(PANEL_RPC_METHOD, ({ payload }) => {
      const request = panelRequestSchema.safeParse(parsePayload(payload));
      if (!request.success) {
        return Promise.reject(
          new RpcError(BAD_PANEL_REQUEST, 'The panel request is not valid'),
        );
      }
      apply(request.data);
      return Promise.resolve('ok');
    });
    return () => {
      room.unregisterRpcMethod(PANEL_RPC_METHOD);
    };
  }, [room]);
}
