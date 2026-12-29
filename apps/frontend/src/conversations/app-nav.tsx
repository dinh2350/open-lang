import type { ReactElement } from 'react';
import { useAuth } from '@/auth/auth-context';
import { HistoryIcon, HomeIcon, PathIcon, ProgressIcon } from '@/icons';
import { NavLink } from '@/nav-link';

/** Links between the Conversation page, the path, the history and what was learned. */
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
      <NavLink href="/conversations" end={false} icon={HistoryIcon}>
        Lịch sử
      </NavLink>
      <NavLink href="/progress" end icon={ProgressIcon}>
        Đã học
      </NavLink>
    </nav>
  );
}
