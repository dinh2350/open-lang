import type { MeetingLine } from '@open-lang/shared';
import './meeting-lines.css';

const timeFormat = new Intl.DateTimeFormat('vi', {
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * What was said, each with its translation: the customer at the left, the
 * Member at the right, each side in its own color.
 */
export function MeetingLines({
  lines,
  language,
  isLive = false,
}: {
  readonly lines: readonly MeetingLine[];
  /** The customer's language. */
  readonly language: string;
  /** Whether the Meeting goes on, so the newest line is what matters. */
  readonly isLive?: boolean;
}) {
  return (
    <ol className="meeting-lines" aria-label="Lời đã nói" data-live={isLive}>
      {lines.map(({ id, speaker, original, translated, startedAt }) => {
        const isMine = speaker === 'me';
        return (
          // The minutes link to the line by this id.
          <li key={id} id={`line-${id}`} data-side={speaker}>
            <span className="meeting-speaker">
              {isMine ? 'Bạn' : 'Khách'}
              <time dateTime={startedAt}>
                {timeFormat.format(new Date(startedAt))}
              </time>
            </span>
            <p lang={isMine ? 'vi' : language}>{original}</p>
            <p className="meeting-translation" lang={isMine ? language : 'vi'}>
              {translated}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
