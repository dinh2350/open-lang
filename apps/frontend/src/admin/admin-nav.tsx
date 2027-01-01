import { useAuth } from '@/auth/auth-context';
import { ContentIcon, UsersIcon } from '@/icons';
import { NavLink } from '@/nav-link';

/** The links to the admin pages, for Admins only. */
export function AdminNav() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return null;
  }
  return (
    <nav aria-label="Admin" className="admin-nav">
      <NavLink href="/admin/content" end={false} icon={ContentIcon}>
        Nội dung
      </NavLink>
      <NavLink href="/admin/users" end={false} icon={UsersIcon}>
        Người dùng
      </NavLink>
    </nav>
  );
}
