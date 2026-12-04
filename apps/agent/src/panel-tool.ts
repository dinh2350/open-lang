import { llm, log } from '@livekit/agents';
import { ParticipantKind } from '@livekit/rtc-node';
import { PANEL_RPC_METHOD, panelRequestSchema } from '@open-lang/shared';

/** How long the Agent waits for the User's browser to answer. */
export const PANEL_RPC_TIMEOUT_MILLISECONDS = 5000;

/**
 * The part of a LiveKit room that `setPanel` uses: who is in it, and the
 * Agent's own participant, which makes the call. A job's `ctx.room` fits it;
 * `localParticipant` is missing until the Agent has joined the room.
 */
export interface PanelRoom {
  readonly remoteParticipants: ReadonlyMap<
    string,
    { readonly identity: string; readonly kind: ParticipantKind }
  >;
  readonly localParticipant?: {
    performRpc(params: {
      destinationIdentity: string;
      method: string;
      payload: string;
      responseTimeout?: number;
    }): Promise<string>;
  };
}

const DESCRIPTION = [
  "Shows or hides the panel beside the lesson on the User's screen.",
  'transcript is the Cuộc nói panel: the text of what you and the User said.',
  'notes is the Ghi chú panel: the notes you saved.',
  'closed hides the panel.',
  'Use it only when the User could not hear or understand you, or asks to see the text or the notes, or asks to close the panel.',
  'Never use it on your own.',
].join(' ');

/**
 * The `setPanel` tool: the model asks the User's browser, through an RPC call
 * to the User's participant, to show the transcript or the Notes, or to close
 * the panel. The call never fails the lesson: when the User is not in the
 * room, or the browser does not answer (an old tab, a timeout), the tool only
 * logs a warning and returns. Like `saveNote`, it returns nothing, so the
 * model has to speak in the same turn.
 */
export function createSetPanelTool(deps: { room: PanelRoom }) {
  const { room } = deps;
  return llm.tool({
    name: 'setPanel',
    description: DESCRIPTION,
    parameters: panelRequestSchema,
    execute: async ({ panel }) => {
      const user = [...room.remoteParticipants.values()].find(
        ({ kind }) => kind === ParticipantKind.STANDARD,
      );
      if (user === undefined || room.localParticipant === undefined) {
        log().warn({ panel }, 'setPanel found no User to call');
        return;
      }
      try {
        await room.localParticipant.performRpc({
          destinationIdentity: user.identity,
          method: PANEL_RPC_METHOD,
          payload: JSON.stringify({ panel }),
          responseTimeout: PANEL_RPC_TIMEOUT_MILLISECONDS,
        });
      } catch (error) {
        log().warn(
          { panel, error: error instanceof Error ? error.message : error },
          'setPanel did not reach the User',
        );
      }
    },
  });
}
