import type { NotesChanged, StoredNote } from '@open-lang/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { isNotesQueryKey } from './notes-panel';
import {
  PENDING_NOTE_CHANGE_TTL_MILLISECONDS,
  type PendingNoteChange,
  stillPending,
  unexpired,
} from './pending-note-changes';

/**
 * The changes the tutor announced that the backend may not list yet, for the
 * panel and the count of the Notes to show at once. `add` takes a change the
 * moment the Agent's call arrives.
 *
 * A change leaves `pending` when the Notes the backend lists reflect it, or
 * when it is 10 seconds old, whichever comes first. A timer drops the oldest
 * one when it expires, so a change the backend refused goes without a poll.
 * The Notes come from the cache of the page's queries, so a Note the backend
 * lists again later, for example one the tutor writes again, is not hidden by
 * a change that was about the Note before it.
 */
export function usePendingNoteChanges(): {
  readonly pending: readonly PendingNoteChange[];
  readonly add: (change: NotesChanged) => void;
} {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<readonly PendingNoteChange[]>([]);

  const add = useCallback((change: NotesChanged) => {
    const receivedAt = Date.now();
    setPending((current) => [...current, { change, receivedAt }]);
  }, []);

  // Stops tracking a change once the Notes of a fetch reflect it.
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'success') {
          return;
        }
        // The cache types a key `any`, so it is checked before it is used.
        const queryKey: unknown = event.query.queryKey;
        if (!isNotesQueryKey(queryKey)) {
          return;
        }
        const serverNotes = queryClient.getQueryData<StoredNote[]>(queryKey);
        if (serverNotes === undefined) {
          return;
        }
        const now = Date.now();
        setPending((current) => {
          const kept = stillPending(serverNotes, current, now);
          // The same array when nothing left, so nothing renders again.
          return kept.length === current.length ? current : kept;
        });
      }),
    [queryClient],
  );

  // Drops the oldest change when it expires; the next oldest then has its
  // turn. They come in order, so the first is the oldest.
  const oldestReceivedAt = pending.at(0)?.receivedAt;
  useEffect(() => {
    if (oldestReceivedAt === undefined) {
      return;
    }
    const expiresAt = oldestReceivedAt + PENDING_NOTE_CHANGE_TTL_MILLISECONDS;
    const timer = setTimeout(
      () => {
        setPending((current) => unexpired(current, expiresAt));
      },
      Math.max(0, expiresAt - Date.now()),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [oldestReceivedAt]);

  return { pending, add };
}
