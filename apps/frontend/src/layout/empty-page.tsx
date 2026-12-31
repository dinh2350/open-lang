import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import type { ComponentProps } from 'react';

/** What a page with nothing on it yet says, and the way to what fills it. */
export function EmptyPage({
  icon,
  title,
  description,
  action,
}: {
  readonly icon: ComponentProps<typeof Icon>['icon'];
  readonly title: string;
  readonly description?: string;
  /** What the link to the lessons says. */
  readonly action: string;
}) {
  return (
    <div className="panel">
      <EmptyState
        icon={
          <span className="empty-icon">
            <Icon icon={icon} />
          </span>
        }
        title={title}
        description={description}
        headingLevel={2}
        actions={<Button label={action} variant="primary" size="lg" href="/" />}
      />
    </div>
  );
}
