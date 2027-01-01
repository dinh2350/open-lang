import type { MeetingDetail } from '@open-lang/shared';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMeetingsApi } from './use-meetings-api';

/** How long after the last key what was typed is saved. */
const SAVE_AFTER_MS = 1000;

/** The name of a Meeting and what the Member writes down, saved as they type. */
export function useOwnNotes({ id, title: before, notes }: MeetingDetail) {
  const { api } = useMeetingsApi();
  const [typed, setTyped] = useState({ title: before, notes });
  const newest = useRef(typed);
  const saved = useRef(typed);

  const { mutate, mutateAsync, isError } = useMutation({
    mutationFn: async () => {
      const { title, notes: written } = newest.current;
      const changes = {
        ...(title !== saved.current.title && { title }),
        ...(written !== saved.current.notes && { notes: written }),
      };
      if (Object.keys(changes).length === 0) return;
      await api.update(id, changes);
      saved.current = { title, notes: written };
    },
  });

  const change = useCallback((changes: Partial<typeof typed>) => {
    newest.current = { ...newest.current, ...changes };
    setTyped(newest.current);
  }, []);

  useEffect(() => {
    const timer = setTimeout(mutate, SAVE_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [typed, mutate]);

  return {
    ...typed,
    change,
    /** Saves now; rejects when it cannot. */
    save: mutateAsync,
    saveSoon: mutate,
    hasSaveFailed: isError,
  };
}
