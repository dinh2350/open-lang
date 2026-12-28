import type { CharacterId } from '@open-lang/shared';

/** Where the character stands. */
export type Backdrop = 'study' | 'meeting' | 'call' | 'office' | 'cafe';

/** The role plays that happen somewhere else than the tutor's study. */
const BACKDROPS: Readonly<Record<string, Backdrop>> = {
  'role-standup': 'meeting',
  'role-client-call': 'call',
  'role-interview': 'office',
  'role-coffee': 'cafe',
};

/** Where the Conversation of a lesson, or of none, happens. */
export function backdropOf(lessonId: string | undefined): Backdrop {
  return BACKDROPS[lessonId ?? ''] ?? 'study';
}

/** The 3D model of a character, a few megabytes: only for a Conversation. */
export function modelOf(character: CharacterId): string {
  return `/avatars/${character}.glb`;
}

/** The picture of a character. */
export function portraitOf(character: CharacterId): string {
  return `/avatars/${character}.webp`;
}
