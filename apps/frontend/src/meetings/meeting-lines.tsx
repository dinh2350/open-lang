import type { MeetingLanguage, MeetingLine } from '@open-lang/shared';
import './meeting-lines.css';

const timeFormat = new Intl.DateTimeFormat('vi', {
  hour: '2-digit',
  minute: '2-digit',
});

/** The time of day, as 09:05. */
export const timeOf = (moment: Date | string): string =>
  timeFormat.format(new Date(moment));

/**
 * What was said. Of an interpreted talk each line stands on its side, with its
 * translation: the customer at the left, the Member at the right. Of any other
 * Meeting nobody knows who spoke, so it reads as one text with times.
 */
export function MeetingLines({
  lines,
  language,
}: {
  readonly lines: readonly MeetingLine[];
  /** The customer's language, if they have one of their own. */
  readonly language: MeetingLanguage | null;
}) {
  return (
    <ol className="meeting-lines" aria-label="Lời đã nói">
      {lines.map((line) =>
        line.speaker === null ? (
          <li key={line.id}>
            <time dateTime={line.startedAt}>{timeOf(line.startedAt)}</time>
            <p>{line.original}</p>
          </li>
        ) : (
          <SidedLine key={line.id} line={line} language={language} />
        ),
      )}
    </ol>
  );
}

function SidedLine({
  line: { speaker, original, translated, startedAt },
  language,
}: {
  readonly line: MeetingLine;
  readonly language: MeetingLanguage | null;
}) {
  const isMine = speaker === 'me';
  const theirs = language ?? undefined;
  return (
    <li data-side={speaker}>
      <span className="meeting-speaker">
        {isMine ? 'Bạn' : 'Khách'}
        <time dateTime={startedAt}>{timeOf(startedAt)}</time>
      </span>
      <p lang={isMine ? 'vi' : theirs}>{original}</p>
      <p className="meeting-translation" lang={isMine ? theirs : 'vi'}>
        {translated}
      </p>
    </li>
  );
}
