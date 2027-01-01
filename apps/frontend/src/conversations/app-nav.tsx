import type { ReactElement } from 'react';
import { useAuth } from '@/auth/auth-context';
import {
  HistoryIcon,
  HomeIcon,
  InterpretIcon,
  NotebookIcon,
  PathIcon,
  ProgressIcon,
} from '@/icons';
import { MEETING_PAGES } from '@/meetings/meeting-kinds';
import { NavLink } from '@/nav-link';

/** Links between the Conversation page, the path, the two kinds of Meeting, the history and what was learned. */
export function AppNav(): ReactElement | null {
  const { user } = useAuth();
  if (user === null) {
    return null;
  }
  return (
    <nav aria-label="Chính" className="app-nav">
      <NavLink href="/" end icon={HomeIcon}>
        Học
      </NavLink>
      <NavLink href="/lessons" end icon={PathIcon}>
        Lộ trình
      </NavLink>
      <NavLink
        href={MEETING_PAGES.interpret.href}
        end={false}
        icon={InterpretIcon}
      >
        {MEETING_PAGES.interpret.label}
      </NavLink>
      <NavLink href={MEETING_PAGES.notes.href} end={false} icon={NotebookIcon}>
        {MEETING_PAGES.notes.label}
      </NavLink>
      <NavLink href="/conversations" end={false} icon={HistoryIcon}>
        Lịch sử
      </NavLink>
      <NavLink href="/progress" end icon={ProgressIcon}>
        Đã học
      </NavLink>
    </nav>
  );
}
