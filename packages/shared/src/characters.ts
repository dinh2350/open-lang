import { z } from 'zod';

/**
 * The characters who can teach, in the order the Start screen shows them.
 * Each one has a model and a portrait in the frontend's `public/avatars`,
 * named after its id, and a voice in the Agent.
 */
export const CHARACTERS = [
  { id: 'freya', name: 'Freya' },
  { id: 'maya', name: 'Maya' },
  { id: 'sofia', name: 'Sofia' },
  { id: 'eleanor', name: 'Eleanor' },
  { id: 'zuri', name: 'Zuri' },
  { id: 'kenji', name: 'Kenji' },
  { id: 'arjun', name: 'Arjun' },
  { id: 'omar', name: 'Omar' },
] as const;

export const characterIdSchema = z.enum(CHARACTERS.map(({ id }) => id));

export type CharacterId = z.infer<typeof characterIdSchema>;

/** Who teaches a User who has not chosen. */
export const DEFAULT_CHARACTER: CharacterId = 'maya';

/** The name a character goes by. */
export function characterName(character: CharacterId): string {
  return CHARACTERS.find(({ id }) => id === character)?.name ?? '';
}
