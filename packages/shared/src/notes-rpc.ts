import { z } from 'zod';
import { noteEditRequestSchema, noteKeySchema } from './note-changes.ts';

/**
 * The RPC method the Agent calls on the Member's browser to say that it
 * deleted or changed a Note, so the Notes panel can show the change before the
 * next poll. The Agent's `deleteNote` and `editNote` tools call it; the lesson
 * screen registers it, and answers `"ok"`.
 */
export const NOTES_RPC_METHOD = 'notesChanged';

/**
 * The payload of the RPC call: the Agent writes it, the browser checks it.
 * An `edit` names the Note and what changed; a `delete` names the Note.
 */
export const notesChangedSchema = z.discriminatedUnion('type', [
  noteEditRequestSchema.extend({ type: z.literal('edit') }),
  z.object({ type: z.literal('delete'), key: noteKeySchema }),
]);

export type NotesChanged = z.infer<typeof notesChangedSchema>;
