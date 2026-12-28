import { type CharacterId, DEFAULT_CHARACTER } from '@open-lang/shared';
import { useRef, useState } from 'react';
import { useAuth } from '@/auth/auth-context';

/** Who teaches the Member, and how they choose another one. */
export interface Tutor {
  readonly character: CharacterId;
  readonly choose: (character: CharacterId) => void;
  /** Whether the last choice is not kept for the next visit. */
  readonly hasSaveFailed: boolean;
}

/**
 * The character of the signed-in Member. A choice counts at once, and is then
 * saved with the account; one that could not be saved counts until the page
 * is left.
 */
export function useTutor(): Tutor {
  const { user, setCharacter, authorizedFetch } = useAuth();
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  const latest = useRef<CharacterId | null>(null);
  // One save at a time, so the last choice is the last one the backend gets.
  const saves = useRef(Promise.resolve());

  async function save(character: CharacterId): Promise<void> {
    const isSaved = await authorizedFetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ character }),
    }).then(
      (response) => response.ok,
      () => false,
    );
    if (latest.current !== character) return;
    // Again: a refresh on the way may have brought the old one back.
    setCharacter(character);
    setHasSaveFailed(!isSaved);
  }

  return {
    character: user?.character ?? DEFAULT_CHARACTER,
    choose: (character) => {
      latest.current = character;
      setCharacter(character);
      setHasSaveFailed(false);
      saves.current = saves.current.then(() => save(character));
    },
    hasSaveFailed,
  };
}
