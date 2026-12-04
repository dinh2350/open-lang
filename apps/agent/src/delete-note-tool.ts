import { llm } from '@livekit/agents';
import { NOTE_LIMITS, noteKeySchema, noteKindSchema } from '@open-lang/shared';
import { z } from 'zod';
import type { BackendClient } from './backend-client.ts';
import { notifyNotesChanged } from './notes-rpc.ts';
import type { PanelRoom } from './panel-tool.ts';

const DESCRIPTION = [
  "Deletes one of the User's notes.",
  'Use it only when the User says they already know a note, or asks you to delete or remove one.',
  'Name the note by its kind and its English, as you saved them.',
  'Never use it on your own.',
  'It returns nothing, so say in the same turn what you deleted.',
].join(' ');

/** The tool's arguments: the key a Note is found by. */
const parameters = z.object({
  kind: noteKindSchema.describe('The kind of the note to delete.'),
  english: z
    .string()
    .max(NOTE_LIMITS.english)
    .describe(
      'The English of the note to delete, as saved. For a correction, the fixed sentence.',
    ),
});

/**
 * The `deleteNote` tool: the model deletes one of the User's Notes when the
 * User says they know it already, or asks for it to go. The backend deletes
 * it, and the User's browser is told by RPC, so the Notes panel shows it
 * before its next poll.
 *
 * The tool does not wait: it starts both calls and returns, so a slow backend
 * or browser never delays the tutor's turn. The HTTP call goes first, through
 * the client it is given, which must be the one of the Conversation's other
 * note writes, so that it keeps its place among them. Neither call rejects.
 * Like `saveNote`, the tool returns nothing, so the model speaks in the same
 * turn. An invalid key goes back to the model as an error, and nothing is
 * sent.
 */
export function createDeleteNoteTool(deps: {
  backend: BackendClient;
  room: PanelRoom;
  roomName: string;
}) {
  const { backend, room, roomName } = deps;
  return llm.tool({
    name: 'deleteNote',
    description: DESCRIPTION,
    parameters,
    execute: (args) => {
      // The parsed key holds the kind and the English and nothing else: it is
      // what the backend and the browser receive.
      const key = noteKeySchema.safeParse(args);
      if (!key.success) {
        return Promise.reject(
          new llm.ToolError(
            `The note was not changed: ${key.error.issues
              .map(
                ({ path, message }) =>
                  `${path.join('.') || 'note'}: ${message}`,
              )
              .join('; ')}`,
          ),
        );
      }
      void backend.deleteNote(roomName, key.data);
      void notifyNotesChanged(room, { type: 'delete', key: key.data });
      return Promise.resolve();
    },
  });
}
