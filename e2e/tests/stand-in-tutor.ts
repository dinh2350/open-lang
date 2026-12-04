import { ParticipantKind, Room } from '@livekit/rtc-node';
import { PANEL_RPC_METHOD, type Panel } from '@open-lang/shared';
import { AccessToken } from 'livekit-server-sdk';

// The LiveKit server, key and secret of playwright.config.ts.
const LIVEKIT_URL = 'ws://localhost:7880';
const LIVEKIT_API_KEY = 'devkey';
const LIVEKIT_API_SECRET = 'secret';

/** How long the stand-in waits for the User's browser to answer a call. */
const RPC_TIMEOUT_MILLISECONDS = 5000;

/**
 * Plays the part of the Agent's `setPanel` tool in an end-to-end test. The
 * Agent of the end-to-end stack uses the fake Provider and never calls a tool,
 * so a second participant of the Conversation's room makes the call instead,
 * through the real LiveKit server and with the same `performRpc` of
 * `@livekit/rtc-node` that the tool uses.
 */
export interface StandInTutor {
  /** Asks the User's browser to show the panel, and gives its answer. */
  setPanel(panel: Panel): Promise<string>;
  /** Leaves the room. */
  leave(): Promise<void>;
}

/** Joins the Conversation's room as the stand-in. The User must be in it. */
export async function joinAsStandInTutor(
  roomName: string,
): Promise<StandInTutor> {
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: 'stand-in-tutor',
    ttl: '5m',
  });
  token.addGrant({ roomJoin: true, room: roomName });
  const room = new Room();
  await room.connect(LIVEKIT_URL, await token.toJwt());

  return {
    async setPanel(panel) {
      // The User's browser, not the Agent that the stack runs.
      const user = [...room.remoteParticipants.values()].find(
        ({ kind }) => kind === ParticipantKind.STANDARD,
      );
      if (user === undefined || room.localParticipant === undefined) {
        throw new Error(`The User is not in the room ${roomName}.`);
      }
      return room.localParticipant.performRpc({
        destinationIdentity: user.identity,
        method: PANEL_RPC_METHOD,
        payload: JSON.stringify({ panel }),
        responseTimeout: RPC_TIMEOUT_MILLISECONDS,
      });
    },
    leave: () => room.disconnect(),
  };
}
