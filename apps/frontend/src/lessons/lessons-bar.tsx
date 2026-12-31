import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import type { LessonCount } from './lesson-count';
import './lessons-bar.css';

/**
 * How many of the lessons are behind the Member, with the mastered ones in a
 * colour of their own. The words beside it say the same, so the part is hidden
 * from assistive technology.
 */
export function LessonsBar({
  title,
  count: { learned, mastered, skipped, of },
}: {
  readonly title: string;
  readonly count: LessonCount;
}) {
  return (
    <div className="lessons-bar">
      <ProgressBar
        label={`Tiến độ ${title}`}
        isLabelHidden
        value={learned + skipped}
        max={of}
      />
      <span
        aria-hidden
        className="lessons-bar-mastered"
        data-testid="mastered-part"
        style={{ width: `${String((mastered / of) * 100)}%` }}
      />
    </div>
  );
}
