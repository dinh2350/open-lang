import { llm } from '@livekit/agents';
import {
  NOTE_LIMITS,
  noteChangesSchema,
  noteKeySchema,
  noteKindSchema,
} from '@open-lang/shared';
import { z } from 'zod';
import type { BackendClient } from './backend-client.ts';
import { notifyNotesChanged } from './notes-rpc.ts';
import type { PanelRoom } from './panel-tool.ts';

const DESCRIPTION = [
  "Changes one of the User's notes.",
  'Use it only when the User asks you to change a note.',
  'Name the note by its kind and its English, as you saved them.',
  'Give the new value of each field to change, and null for each field to leave as it is.',
  'Change at least one field.',
  'Never use it on your own.',
  'It returns nothing, so say in the same turn what you changed.',
  // The limit is in the parameters too, but a model can overshoot it: say it.
  `Keep each field under ${String(NOTE_LIMITS.english)} characters.`,
].join(' ');

/**
 * The tool's arguments. OpenAI's strict mode needs every field, so the new
 * values are nullable rather than optional: null leaves the field as it is.
 */
const parameters = z.object({
  kind: noteKindSchema.describe('The kind of the note to change, as saved.'),
  english: z
    .string()
    .max(NOTE_LIMITS.english)
    .describe(
      'The English of the note to change, as saved. For a correction, the fixed sentence.',
    ),
  newKind: noteKindSchema
    .nullable()
    .describe('The new kind of the note, or null to leave it.'),
  newEnglish: z
    .string()
    .max(NOTE_LIMITS.english)
    .nullable()
    .describe('The new English of the note, or null to leave it.'),
  newMeaning: z
    .string()
    .max(NOTE_LIMITS.meaning)
    .nullable()
    .describe(
      'The new meaning of the note, in Vietnamese, or null to leave it.',
    ),
  newSaid: z
    .string()
    .max(NOTE_LIMITS.said)
    .nullable()
    .describe(
      'For a correction, the new words the User said, or null to leave it. Required when newKind is correction and the note is not one yet: ask the User what they said.',
    ),
});

/** The tool's name for each field of the changes, for the error the model reads. */
const PARAMETER_OF_CHANGE: ReadonlyMap<string, string> = new Map([
  ['kind', 'newKind'],
  ['english', 'newEnglish'],
  ['meaning', 'newMeaning'],
  ['said', 'newSaid'],
]);

/** What is wrong with the changes, by the name the model knows each field by. */
function changesProblem({ path, message }: z.core.$ZodIssue): string {
  // The rule "at least one field" has an empty path: no field, so `changes`.
  const name = PARAMETER_OF_CHANGE.get(path.join('.'));
  return `${name ?? 'changes'}: ${message}`;
}

/**
 * Whether the model gave a new value. Models often send "" for what should be
 * null (see `saveNote`), and no Note field can be empty, so a blank is no
 * value: it leaves the field as it is, as a null does.
 */
function isGiven(value: string | null): value is string {
  return value !== null && value.trim() !== '';
}

/** What is wrong with the key. */
function keyProblem({ path, message }: z.core.$ZodIssue): string {
  return `${path.join('.') || 'note'}: ${message}`;
}

/**
 * A move to a correction needs `said`, which a model cannot guess: it tells the
 * model to ask. It names the field and never the Note's text.
 */
const MOVE_NEEDS_SAID =
  'newSaid: A move to a correction needs what the User said. Ask the User what they said, then call editNote again.';

/** The error that tells the model the note was not changed, and why. */
function refusal(problems: readonly string[]): Promise<never> {
  return Promise.reject(
    new llm.ToolError(`The note was not changed: ${problems.join('; ')}`),
  );
}

/**
 * The `editNote` tool: the model changes one of the User's Notes when the
 * User asks. The backend changes it, and the User's browser is told by RPC,
 * so the Notes panel shows it before its next poll.
 *
 * The tool does not wait: it starts both calls and returns, so a slow backend
 * or browser never delays the tutor's turn. The HTTP call goes first, through
 * the client it is given, which must be the one of the Conversation's other
 * note writes, so that it keeps its place among them. Neither call rejects.
 * Like `saveNote`, the tool returns nothing, so the model speaks in the same
 * turn. An invalid key, or an edit that changes nothing, breaks the Note's
 * limits or moves a Note to a correction without what the User said, goes back
 * to the model as an error, and nothing is sent.
 */
export function createEditNoteTool(deps: {
  backend: BackendClient;
  room: PanelRoom;
  roomName: string;
}) {
  const { backend, room, roomName } = deps;
  return llm.tool({
    name: 'editNote',
    description: DESCRIPTION,
    parameters,
    execute: (args) => {
      // The parsed key holds the kind and the English and nothing else: it is
      // what the backend and the browser receive. The changes are the new
      // values the model gave; a null or a blank leaves its field as it is.
      const key = noteKeySchema.safeParse(args);
      const changes = noteChangesSchema.safeParse(
        Object.fromEntries(
          Object.entries({
            kind: args.newKind,
            english: args.newEnglish,
            meaning: args.newMeaning,
            said: args.newSaid,
          }).filter(([, value]) => isGiven(value)),
        ),
      );
      if (!key.success || !changes.success) {
        return refusal([
          ...(key.success ? [] : key.error.issues.map(keyProblem)),
          ...(changes.success ? [] : changes.error.issues.map(changesProblem)),
        ]);
      }
      // The one invalid edit the tool can see from its own arguments, as the
      // Note's kind is in the key. The backend refuses it too, but the tools
      // do not wait, so the model would hear success and say it changed.
      if (
        key.data.kind !== 'correction' &&
        changes.data.kind === 'correction' &&
        changes.data.said === undefined
      ) {
        return refusal([MOVE_NEEDS_SAID]);
      }
      void backend.editNote(roomName, key.data, changes.data);
      void notifyNotesChanged(room, {
        type: 'edit',
        key: key.data,
        changes: changes.data,
      });
      return Promise.resolve();
    },
  });
}
