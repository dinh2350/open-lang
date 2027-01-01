import type { MeetingLine } from '@open-lang/shared';

/** What was said, each with its translation. */
export function MeetingLines({
  lines,
  language,
}: {
  readonly lines: readonly MeetingLine[];
  /** The customer's language. */
  readonly language: string;
}) {
  return (
    <ol className="meeting-lines" aria-label="Lời đã nói">
      {lines.map(({ id, speaker, original, translated }) => {
        const isMine = speaker === 'me';
        return (
          // The minutes link to the line by this id.
          <li key={id} id={`line-${id}`} data-speaker={speaker}>
            <span className="meeting-speaker">{isMine ? 'Bạn' : 'Khách'}</span>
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
