import type { ChangeSettingsRequest } from '@open-lang/shared';
import { useRef, useState } from 'react';
import { useAuth } from './auth-context';

/** How the Member changes what they chose. */
interface Settings {
  readonly change: (settings: ChangeSettingsRequest) => void;
  /** Whether the last change is not kept for the next visit. */
  readonly hasSaveFailed: boolean;
}

/**
 * Changes settings of the signed-in Member. A change counts at once, and is
 * then saved with the account; one that could not be saved counts until the
 * page is left.
 */
export function useSettings(): Settings {
  const { changeUser, authorizedFetch } = useAuth();
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  const latest = useRef<ChangeSettingsRequest | null>(null);
  // One save at a time, so the last choice is the last one the backend gets.
  const saves = useRef(Promise.resolve());

  async function save(settings: ChangeSettingsRequest): Promise<void> {
    const isSaved = await authorizedFetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    }).then(
      (response) => response.ok,
      () => false,
    );
    if (latest.current !== settings) return;
    // Again: a refresh on the way may have brought the old one back.
    changeUser(settings);
    setHasSaveFailed(!isSaved);
  }

  return {
    change: (settings) => {
      latest.current = settings;
      changeUser(settings);
      setHasSaveFailed(false);
      saves.current = saves.current.then(() => save(settings));
    },
    hasSaveFailed,
  };
}
