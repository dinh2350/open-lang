import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import type { ComponentType, ReactElement, SVGProps } from 'react';
import { useMatch } from 'react-router';

/**
 * A link in a nav. The link to the page you are on says so with
 * `aria-current="page"`, as react-router's `NavLink` did, and shows in the
 * accent color on a tinted ground (app-header.css).
 */
export function NavLink({
  href,
  end,
  icon,
  children,
}: {
  readonly href: string;
  /** Only the exact path is this page, not the paths under it. */
  readonly end: boolean;
  readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
  readonly children: string;
}): ReactElement {
  const isActive = useMatch({ path: href, end }) !== null;
  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      color={isActive ? 'accent' : 'secondary'}
      weight="medium"
      className="nav-link"
    >
      <span className="nav-link-in">
        <Icon icon={icon} />
        <span className="nav-link-name">{children}</span>
      </span>
    </Link>
  );
}
