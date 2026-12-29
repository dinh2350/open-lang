import type { ReactElement, ReactNode } from 'react';
import { useAuth } from './auth/auth-context';
import { SignOutButton } from './auth/sign-out-button';
import { BrandLogo } from './brand/brand-logo';
import { ModeToggle } from './theme/mode-toggle';
import './app-header.css';

/**
 * The logo, the links passed in, the light or dark mode switch and, while a
 * User is signed in, a way to sign out. A bar across the top while nobody is
 * signed in; after that a column at the side of a wide window, and on a
 * narrow one a bar at the top with the main links at the foot of the screen.
 * It is out of the way during a lesson (app-header.css).
 */
export function AppHeader({
  children,
}: {
  readonly children?: ReactNode;
}): ReactElement {
  const { user } = useAuth();
  return (
    <header className="app-header" data-signed-in={user !== null}>
      <BrandLogo />
      {children}
      <div className="app-header-end">
        <ModeToggle />
        {user !== null && <SignOutButton />}
      </div>
    </header>
  );
}
