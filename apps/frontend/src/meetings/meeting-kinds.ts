import type { MeetingKind, MeetingSummary } from '@open-lang/shared';

/** The page of each kind of Meeting; a Meeting of it is at `href`/its id. */
export const MEETING_PAGES = {
  interpret: { href: '/interpret', label: 'Phiên dịch' },
  notes: { href: '/meetings', label: 'Ghi chép' },
} as const satisfies Record<MeetingKind, object>;

/** What a Meeting is called; one just begun may have no name yet. */
export const titleOf = ({ title }: Pick<MeetingSummary, 'title'>): string =>
  title || 'Cuộc họp chưa đặt tên';
