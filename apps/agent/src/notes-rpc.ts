import { log } from '@livekit/agents';
import { ParticipantKind } from '@livekit/rtc-node';
import { NOTES_RPC_METHOD, type NotesChanged } from '@open-lang/shared';
import {
  PANEL_RPC_TIMEOUT_MILLISECONDS,
  type PanelRoom,
} from './panel-tool.ts';

/**
 * Tells the User's browser, through an RPC call to the User's participant,
 * that the Agent deleted or changed a Note, so the Notes panel can show it
 * before its next poll. It finds the User as `setPanel` does (the first
 * remote participant of kind `STANDARD`) and waits as long for the answer.
 *
 * Never rejects: the change itself is made by the backend, and the browser
 * only hears of it. When the User is not in the room, or the browser does not
 * answer (an old tab, a timeout), it logs a warning and resolves. The warning
 * carries the type of the change and the error's message, never the Note.
 */
export async function notifyNotesChanged(
  room: PanelRoom,
  change: NotesChanged,
): Promise<void> {
  const user = [...room.remoteParticipants.values()].find(
    ({ kind }) => kind === ParticipantKind.STANDARD,
  );
  if (user === undefined || room.localParticipant === undefined) {
    log().warn({ type: change.type }, 'notesChanged found no User to call');
    return;
  }
  try {
    await room.localParticipant.performRpc({
      destinationIdentity: user.identity,
      method: NOTES_RPC_METHOD,
      payload: JSON.stringify(change),
      responseTimeout: PANEL_RPC_TIMEOUT_MILLISECONDS,
    });
  } catch (error) {
    log().warn(
      {
        type: change.type,
        error: error instanceof Error ? error.message : error,
      },
      'notesChanged did not reach the User',
    );
  }
}
