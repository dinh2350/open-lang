import type { MeetingKind } from '@open-lang/shared';

/** The page of each kind of Meeting; a Meeting of it is at `href`/its id. */
export const MEETING_PAGES = {
  interpret: { href: '/interpret', label: 'Phiên dịch' },
  notes: { href: '/meetings', label: 'Ghi chép' },
} as const satisfies Record<MeetingKind, object>;
