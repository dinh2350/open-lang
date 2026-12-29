import { type CharacterId, DEFAULT_CHARACTER } from '@open-lang/shared';
import { useAuth } from '@/auth/auth-context';
import { useSettings } from '@/auth/use-settings';

/** Who teaches the Member, and how they choose another one. */
export interface Tutor {
  readonly character: CharacterId;
  readonly choose: (character: CharacterId) => void;
  /** Whether the last choice is not kept for the next visit. */
  readonly hasSaveFailed: boolean;
}

/** The character of the signed-in Member. */
export function useTutor(): Tutor {
  const { user } = useAuth();
  const { change, hasSaveFailed } = useSettings();
  return {
    character: user?.character ?? DEFAULT_CHARACTER,
    choose: (character) => {
      change({ character });
    },
    hasSaveFailed,
  };
}
