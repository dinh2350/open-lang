import { lessonById } from '@open-lang/shared';

/** Where the character stands. */
export type Backdrop = 'study' | 'meeting' | 'call' | 'office' | 'cafe';

/** The role plays that happen somewhere else than the tutor's study. */
const BACKDROPS: Readonly<Record<string, Backdrop>> = {
  'role-standup': 'meeting',
  'role-client-call': 'call',
  'role-interview': 'office',
  'role-coffee': 'cafe',
};

/** Who is shown, and where, for the Conversation of a lesson or of none. */
export function lookOf(lessonId: string | undefined): {
  readonly model: string;
  readonly backdrop: Backdrop;
} {
  const presenter = lessonById(lessonId)?.role?.voice ?? 'woman';
  return {
    model: `/avatars/${presenter}.glb`,
    backdrop: BACKDROPS[lessonId ?? ''] ?? 'study',
  };
}
