import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { useId } from 'react';
import type { WeekDay } from '@/habit/streak';
import { DoneIcon, FlameIcon } from '@/icons';
import { doneText } from '@/lessons/done-text';

/** How much of the path the Member has done. */
export interface PathProgress {
  readonly title: string;
  readonly done: number;
  /** The lessons the Member need not have: they passed the test. */
  readonly skipped?: number;
  readonly of: number;
}

/** The days in a row with a lesson, and which days of this week had one. */
export function HabitCard({
  streak,
  xp,
  week,
}: {
  readonly streak: number;
  readonly xp: number;
  readonly week: readonly WeekDay[];
}) {
  const points = xp > 0 ? ` · ${String(xp)} XP` : '';
  return (
    <div className="start-tile">
      <p className="start-streak" data-on={streak > 0}>
        <Icon icon={FlameIcon} />
        <span>
          {streak > 0
            ? `Chuỗi ngày học: ${String(streak)} ngày${points}`
            : 'Học 3 phút hôm nay để mở chuỗi mới'}
        </span>
      </p>
      {week.length > 0 && (
        <ul className="start-week" aria-label="Tuần này">
          {week.map(({ label, isStudied, isToday }) => (
            <li key={label} data-studied={isStudied} data-today={isToday}>
              <span className="start-day">{label}</span>
              <span className="out-of-sight">
                {isStudied ? ': đã học' : ': chưa học'}
              </span>
              <span className="start-dot">
                {isStudied && <Icon icon={DoneIcon} size="sm" />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** How far the path is, and the way to it. */
export function PathCard({ title, done, skipped = 0, of }: PathProgress) {
  const titleId = useId();
  return (
    <section className="start-tile" aria-labelledby={titleId}>
      <h2 className="start-tile-title" id={titleId}>
        {title}
      </h2>
      <ProgressBar
        label={`Tiến độ ${title}`}
        isLabelHidden
        variant="success"
        value={done + skipped}
        max={of}
      />
      <div className="start-tile-foot">
        <Text as="p" type="supporting" color="secondary">
          {doneText(done, skipped, of)}
        </Text>
        <Link href="/lessons">Xem tất cả bài</Link>
      </div>
    </section>
  );
}
