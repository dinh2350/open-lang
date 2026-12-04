import { z } from 'zod';
import { NOTE_LIMITS, noteKindSchema, noteSchema, type Note } from './note.ts';

/** Quotes around an item, which carry no part of it. */
const QUOTES = ['"', "'"];
/** What may come before an item and carries no part of it. */
const LEADING_NOISE = new Set([' ', ...QUOTES]);
/**
 * What may come after an item and carries no part of it: what ends a
 * sentence or a clause, and closing quotes. NFKC has already turned `…` into
 * three dots.
 */
const TRAILING_NOISE = new Set([' ', '.', '!', '?', ',', ';', ':', ...QUOTES]);

/**
 * The key two spellings of the same English item share: Unicode forms,
 * typographic quotes, case, runs of whitespace, surrounding quotes and the
 * punctuation that ends a sentence do not tell items apart. Punctuation
 * inside the item stays. Notes are written by models, which mix `’` and `'`.
 */
export function normalizeKey(english: string): string {
  const spaced = english
    .normalize('NFKC')
    .replaceAll(/[‘’]/g, "'")
    .replaceAll(/[“”]/g, '"')
    .toLowerCase()
    .replaceAll(/\s+/g, ' ');
  let end = spaced.length;
  while (end > 0 && TRAILING_NOISE.has(spaced.charAt(end - 1))) end--;
  let start = 0;
  while (start < end && LEADING_NOISE.has(spaced.charAt(start))) start++;
  return spaced.slice(start, end);
}

/** How the Agent names a Note: by its kind and its English. */
export const noteKeySchema = z.object({
  kind: noteKindSchema,
  english: z.string().min(1).max(NOTE_LIMITS.english),
});

export type NoteKey = z.infer<typeof noteKeySchema>;

/** What the Agent may change in a Note: at least one field, never `id`. */
export const noteChangesSchema = z
  .object({
    kind: noteKindSchema.optional(),
    english: z.string().min(1).max(NOTE_LIMITS.english).optional(),
    meaning: z.string().min(1).max(NOTE_LIMITS.meaning).optional(),
    said: z.string().min(1).max(NOTE_LIMITS.said).optional(),
  })
  .refine(
    ({ kind, english, meaning, said }) =>
      [kind, english, meaning, said].some((field) => field !== undefined),
    { message: 'A change needs at least one field.' },
  );

export type NoteChanges = z.infer<typeof noteChangesSchema>;

/**
 * Body of the request that changes a Note: the Note's key and what to change
 * in it.
 */
export const noteEditRequestSchema = z.object({
  key: noteKeySchema,
  changes: noteChangesSchema,
});

export type NoteEditRequest = z.infer<typeof noteEditRequestSchema>;

export type NoteLookup<N> =
  { status: 'found'; note: N } | { status: 'not-found' | 'ambiguous' };

/**
 * The Note the key names. Only Notes of the key's kind count. An exact match
 * of the English wins; otherwise the Notes whose English has the same
 * `normalizeKey` are the candidates, and two of them are `ambiguous`.
 */
export function findNote<N extends Note>(
  notes: readonly N[],
  key: NoteKey,
): NoteLookup<N> {
  const ofKind = notes.filter(({ kind }) => kind === key.kind);
  const exact = ofKind.find(({ english }) => english === key.english);
  if (exact) return { status: 'found', note: exact };

  const wanted = normalizeKey(key.english);
  const matches = ofKind.filter(
    ({ english }) => normalizeKey(english) === wanted,
  );
  if (matches.length === 1) return { status: 'found', note: matches[0] };
  return { status: matches.length === 0 ? 'not-found' : 'ambiguous' };
}

export type NoteChangeResult<N> =
  | { status: 'changed'; note: N }
  | { status: 'not-found' | 'ambiguous' | 'collision' | 'invalid' };

/**
 * The Note the key names with `changes` applied, and nothing else changed
 * (`id`, `createdAt` and any other field stay). `said` is the Member's words
 * in a correction: a move away from `correction` clears it, and a `said`
 * given for another kind is ignored. A change that leaves a Note `noteSchema`
 * refuses is `invalid`; one that gives it the English of another Note of the
 * same kind (after `normalizeKey`) is a `collision`; a change that leaves
 * `kind` and `english` as they were never is, even beside a case-twin. Never
 * changes `notes`.
 */
export function changeNote<N extends Note>(
  notes: readonly N[],
  key: NoteKey,
  changes: NoteChanges,
): NoteChangeResult<N> {
  const lookup = findNote(notes, key);
  if (lookup.status !== 'found') return { status: lookup.status };
  const found = lookup.note;

  const kind = changes.kind ?? found.kind;
  const checked = noteSchema.safeParse({
    kind,
    english: changes.english ?? found.english,
    meaning: changes.meaning ?? found.meaning,
    said: kind === 'correction' ? (changes.said ?? found.said) : null,
  });
  if (!checked.success) return { status: 'invalid' };
  const next = checked.data;

  if (next.kind !== found.kind || next.english !== found.english) {
    const wanted = normalizeKey(next.english);
    const collides = notes.some(
      (other) =>
        other !== found &&
        other.kind === next.kind &&
        normalizeKey(other.english) === wanted,
    );
    if (collides) return { status: 'collision' };
  }

  return { status: 'changed', note: { ...found, ...next } };
}
