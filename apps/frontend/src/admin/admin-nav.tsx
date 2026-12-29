import { useAuth } from '@/auth/auth-context';
import { UsersIcon } from '@/icons';
import { NavLink } from '@/nav-link';

/** The link to the admin Users page, for Admins only. */
export function AdminNav() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return null;
  }
  return (
    <nav aria-label="Admin" className="admin-nav">
      <NavLink href="/admin/users" end={false} icon={UsersIcon}>
        Manage Users
      </NavLink>
    </nav>
  );
}
