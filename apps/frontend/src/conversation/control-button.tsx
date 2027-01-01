import { Icon } from '@astryxdesign/core/Icon';
import type { ComponentProps, ReactElement, ReactNode, Ref } from 'react';
import './control-button.css';

/**
 * A button of the lesson's controls: a round icon with its name under it, as
 * in a video call, or beside it on a screen too short for two lines.
 */
export function ControlButton({
  ref,
  label,
  icon,
  tone = 'plain',
  badge,
  isExpanded,
  isPending = false,
  onClick,
}: {
  readonly ref?: Ref<HTMLButtonElement>;
  readonly label: string;
  readonly icon: ComponentProps<typeof Icon>['icon'];
  /**
   * `off` for what is switched off, `end` for what ends the lesson, `main` for
   * the one pressed most.
   */
  readonly tone?: 'plain' | 'off' | 'end' | 'main';
  /** A count, at the corner of the icon. */
  readonly badge?: ReactNode;
  /** Whether what the button opens is open, when it opens something. */
  readonly isExpanded?: boolean;
  /** The last press is still being carried out. */
  readonly isPending?: boolean;
  readonly onClick: () => void;
}): ReactElement {
  return (
    <button
      ref={ref}
      type="button"
      className="control"
      data-tone={tone}
      aria-expanded={isExpanded}
      disabled={isPending}
      onClick={onClick}
    >
      <span className="control-face">
        <Icon icon={icon} />
      </span>
      <span className="control-name">{label}</span>
      {badge !== undefined && <span className="control-badge">{badge}</span>}
    </button>
  );
}
