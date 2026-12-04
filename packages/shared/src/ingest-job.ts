import { z } from 'zod';
import { noteChangesSchema, noteKeySchema } from './note-changes.ts';
import { noteSchema } from './note.ts';

const roomName = z.string().min(1);

/**
 * A job on the `ingest` queue: what the Agent sends the backend about a
 * Conversation, to be done in order, one at a time. It names the Conversation
 * by its room. Turns keep their own route.
 */
export const ingestJobSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('saveNote'), roomName, note: noteSchema }),
  z.object({
    type: z.literal('editNote'),
    roomName,
    key: noteKeySchema,
    changes: noteChangesSchema,
  }),
  z.object({ type: z.literal('deleteNote'), roomName, key: noteKeySchema }),
  z.object({ type: z.literal('end'), roomName }),
]);

export type IngestJob = z.infer<typeof ingestJobSchema>;
