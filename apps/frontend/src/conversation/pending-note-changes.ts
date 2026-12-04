import {
  changeNote,
  findNote,
  type NotesChanged,
  type StoredNote,
} from '@open-lang/shared';

/**
 * How long a change the Agent announced stays on screen when the Notes the
 * backend lists never show it, for example when the backend refused it.
 */
export const PENDING_NOTE_CHANGE_TTL_MILLISECONDS = 10_000;

/**
 * A change to a Note that the Agent announced, and the backend may not list
 * yet: the panel shows it at once instead of at the next poll.
 */
export interface PendingNoteChange {
  readonly change: NotesChanged;
  /** When the browser received it, in milliseconds since the epoch. */
  readonly receivedAt: number;
}

/** `notes` with one change applied, or as they are when it has no effect. */
function applyChange(
  notes: readonly StoredNote[],
  change: NotesChanged,
): readonly StoredNote[] {
  if (change.type === 'delete') {
    const lookup = findNote(notes, change.key);
    return lookup.status === 'found'
      ? notes.filter((note) => note !== lookup.note)
      : notes;
  }
  const result = changeNote(notes, change.key, change.changes);
  if (result.status !== 'changed') return notes;
  return notes.map((note) => (note.id === result.note.id ? result.note : note));
}

/**
 * `notes` with each pending change applied in order; a change that finds no
 * Note, is ambiguous, collides or is invalid is skipped. Never changes `notes`.
 */
export function applyPendingChanges(
  notes: readonly StoredNote[],
  pending: readonly PendingNoteChange[],
): StoredNote[] {
  return [
    ...pending.reduce<readonly StoredNote[]>(
      (shown, { change }) => applyChange(shown, change),
      notes,
    ),
  ];
}

/** Whether two Notes say the same, whatever their ids. */
function sameText(a: StoredNote, b: StoredNote): boolean {
  return (
    a.kind === b.kind &&
    a.english === b.english &&
    a.meaning === b.meaning &&
    a.said === b.said
  );
}

/**
 * Whether `notes` already show the change: a delete finds no Note, an edit
 * finds no Note under its key (it was renamed, moved or deleted), or an edit
 * finds a Note that already equals the changed one.
 */
function isReflected(
  notes: readonly StoredNote[],
  change: NotesChanged,
): boolean {
  const lookup = findNote(notes, change.key);
  if (lookup.status === 'not-found') return true;
  if (lookup.status !== 'found' || change.type === 'delete') return false;
  const result = changeNote(notes, change.key, change.changes);
  return result.status === 'changed' && sameText(result.note, lookup.note);
}

/** The changes that are younger than the TTL at `now`. */
export function unexpired(
  pending: readonly PendingNoteChange[],
  now: number,
): PendingNoteChange[] {
  return pending.filter(
    ({ receivedAt }) => now - receivedAt < PENDING_NOTE_CHANGE_TTL_MILLISECONDS,
  );
}

/**
 * The changes still worth showing: younger than the TTL and not yet reflected
 * by `serverNotes`. Each change is judged against the Notes as the changes
 * kept before it leave them, because it may name a Note by what an earlier
 * change gave it.
 */
export function stillPending(
  serverNotes: readonly StoredNote[],
  pending: readonly PendingNoteChange[],
  now: number,
): PendingNoteChange[] {
  const kept: PendingNoteChange[] = [];
  for (const entry of unexpired(pending, now)) {
    const shown = applyPendingChanges(serverNotes, kept);
    if (!isReflected(shown, entry.change)) kept.push(entry);
  }
  return kept;
}
