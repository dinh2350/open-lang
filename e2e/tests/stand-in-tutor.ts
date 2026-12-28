import { ParticipantKind, Room, RoomEvent } from '@livekit/rtc-node';
import {
  NOTES_RPC_METHOD,
  type NotesChanged,
  PANEL_RPC_METHOD,
  type Panel,
} from '@open-lang/shared';
import { AccessToken } from 'livekit-server-sdk';

// The LiveKit server, key and secret of playwright.config.ts.
const LIVEKIT_URL = 'ws://localhost:7880';
const LIVEKIT_API_KEY = 'devkey';
const LIVEKIT_API_SECRET = 'secret';

/** How long the stand-in waits for the User's browser to answer a call. */
const RPC_TIMEOUT_MILLISECONDS = 5000;

/**
 * Plays the part of the Agent's `setPanel`, `deleteNote` and `editNote` tools,
 * and of what it says and reads, in an end-to-end test. The Agent of the end-to-end stack uses the fake
 * Provider and never calls a tool, so a second participant of the
 * Conversation's room makes the calls instead, through the real LiveKit server
 * and with the same `performRpc` of `@livekit/rtc-node` that the tools use.
 */
export interface StandInTutor {
  /** Asks the User's browser to show the panel, and gives its answer. */
  setPanel(panel: Panel): Promise<string>;
  /**
   * Tells the User's browser that a Note was deleted or changed, as the
   * tools do, and gives its answer. It sends no HTTP call.
   */
  notesChanged(change: NotesChanged): Promise<string>;
  /** Says a line, which the User's browser shows as the tutor's. */
  says(line: string): Promise<void>;
  /** Writes down a line as the User's, as the Agent does with what it hears. */
  hears(line: string): Promise<void>;
  /** What the User has sent the tutor in text, oldest first. */
  asked(): readonly string[];
  /**
   * Waits for the LiveKit server to report that the User is speaking. Call it
   * before the User can start, as it sees changes only.
   */
  hearsUserSpeak(): Promise<void>;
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
  // As the Agent's token: the server then lets it send what it heard on the
  // User's behalf.
  token.addGrant({ roomJoin: true, room: roomName, agent: true });
  const room = new Room();
  await room.connect(LIVEKIT_URL, await token.toJwt());

  const asked: string[] = [];
  room.registerTextStreamHandler('lk.chat', (reader) => {
    void reader.readAll().then((text) => {
      asked.push(text);
    });
  });
  let lines = 0;

  /** Calls `method` on the User's browser, not on the Agent the stack runs. */
  function callUser(method: string, payload: string): Promise<string> {
    const user = [...room.remoteParticipants.values()].find(
      ({ kind }) => kind === ParticipantKind.STANDARD,
    );
    if (user === undefined || room.localParticipant === undefined) {
      throw new Error(`The User is not in the room ${roomName}.`);
    }
    return room.localParticipant.performRpc({
      destinationIdentity: user.identity,
      method,
      payload,
      responseTimeout: RPC_TIMEOUT_MILLISECONDS,
    });
  }

  /** Sends a transcription, on the User's behalf when `senderIdentity` is theirs. */
  async function transcribe(
    line: string,
    senderIdentity?: string,
  ): Promise<void> {
    lines += 1;
    // `streamText`, as the Agent does: it carries `senderIdentity`.
    const writer = await room.localParticipant?.streamText({
      topic: 'lk.transcription',
      attributes: {
        'lk.segment_id': `stand-in-${String(lines)}`,
        'lk.transcription_final': 'true',
      },
      ...(senderIdentity !== undefined && { senderIdentity }),
    });
    await writer?.write(line);
    await writer?.close();
  }

  return {
    setPanel: async (panel) =>
      callUser(PANEL_RPC_METHOD, JSON.stringify({ panel })),
    notesChanged: async (change) =>
      callUser(NOTES_RPC_METHOD, JSON.stringify(change)),
    says: (line) => transcribe(line),
    hears: async (line) => {
      const user = [...room.remoteParticipants.values()].find(
        ({ kind }) => kind === ParticipantKind.STANDARD,
      );
      if (user === undefined) {
        throw new Error(`The User is not in the room ${roomName}.`);
      }
      await transcribe(line, user.identity);
    },
    asked: () => asked,
    hearsUserSpeak: () =>
      new Promise((resolve) => {
        room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
          if (speakers.some(({ kind }) => kind === ParticipantKind.STANDARD)) {
            resolve();
          }
        });
      }),
    leave: () => room.disconnect(),
  };
}
