import { Icon } from '@astryxdesign/core/Icon';
import { type ComponentType, type SVGProps, useId } from 'react';
import { Link } from 'react-router';

/** The color of an activity's icon. */
type Tint = 'blue' | 'green' | 'orange' | 'purple';

interface ActivityProps {
  readonly title: string;
  readonly note: string;
  readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
  readonly tint: Tint;
  /** Where it is, when it has a page; otherwise pressing it calls `onStart`. */
  readonly href?: string;
  readonly onStart?: () => void;
  /** It cannot be started now; a page always opens. */
  readonly isDisabled?: boolean;
}

/** Something to do besides the lesson: a card, all of which can be pressed. */
export function Activity({
  title,
  note,
  icon,
  tint,
  href,
  onStart,
  isDisabled = false,
}: ActivityProps) {
  const titleId = useId();
  const noteId = useId();
  const named = {
    className: 'activity',
    'aria-labelledby': titleId,
    'aria-describedby': noteId,
  };
  const content = (
    <>
      <span className="activity-icon" data-tint={tint}>
        <Icon icon={icon} />
      </span>
      <span className="activity-title" id={titleId}>
        {title}
      </span>
      <span className="activity-note" id={noteId}>
        {note}
      </span>
    </>
  );
  return href === undefined ? (
    <button type="button" {...named} disabled={isDisabled} onClick={onStart}>
      {content}
    </button>
  ) : (
    <Link to={href} {...named}>
      {content}
    </Link>
  );
}
