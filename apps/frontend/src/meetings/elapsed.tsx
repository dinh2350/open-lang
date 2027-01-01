import type { MeetingLine } from '@open-lang/shared';
import { useEffect, useState } from 'react';

const two = (value: number) => String(value).padStart(2, '0');

/** Seconds as a clock shows them: 4:05, or 1:04:05. */
export function clockOf(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = two(seconds % 60);
  return hours === 0
    ? `${String(minutes)}:${rest}`
    : `${String(hours)}:${two(minutes)}:${rest}`;
}

/** How long was spoken, from the first line to the last, in seconds. */
export function spokenSeconds(lines: readonly MeetingLine[]): number {
  const first = lines.at(0);
  const last = lines.at(-1);
  if (first === undefined || last === undefined) return 0;
  return Math.round(
    (Date.parse(last.startedAt) - Date.parse(first.startedAt)) / 1000,
  );
}

/** How long the Meeting has been interpreted; it stands still in a pause. */
export function Elapsed({
  from,
  isRunning,
}: {
  /** The seconds before the page was opened. */
  readonly from: number;
  readonly isRunning: boolean;
}) {
  const [seconds, setSeconds] = useState(from);
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setSeconds((count) => count + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [isRunning]);
  return <span className="meeting-clock">{clockOf(seconds)}</span>;
}
