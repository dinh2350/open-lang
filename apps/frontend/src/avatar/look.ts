import type { CharacterId } from '@open-lang/shared';

/** Where the character stands. */
export type Backdrop = 'study' | 'meeting' | 'call' | 'office' | 'cafe';

/** The places the scene of a role play may name, the surest first. */
const PLACES: readonly (readonly [RegExp, Backdrop])[] = [
  [/\b(cafe|café|coffee|restaurant|bar|lunch|dinner)(?!\p{L})/iu, 'cafe'],
  [/\b(phone|call|calls|calling|video)\b/i, 'call'],
  [/\b(meeting|presentation|conference|team)\b/i, 'meeting'],
  [/\b(office|interview|colleague|manager|company)\b/i, 'office'],
];

/** Where a Conversation happens: where its scene says, or at the tutor's. */
export function backdropOf(scene: string | undefined): Backdrop {
  const place = PLACES.find(([words]) => words.test(scene ?? ''));
  return place?.[1] ?? 'study';
}

/** The 3D model of a character, a few megabytes: only for a Conversation. */
export function modelOf(character: CharacterId): string {
  return `/avatars/${character}.glb`;
}

/** The picture of a character. */
export function portraitOf(character: CharacterId): string {
  return `/avatars/${character}.webp`;
}
