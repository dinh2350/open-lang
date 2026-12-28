const two = (value: number) => String(value).padStart(2, '0');

/** `date` as iCalendar writes a local time, with no time zone. */
function localStamp(date: Date): string {
  const day = `${String(date.getFullYear())}${two(date.getMonth() + 1)}${two(date.getDate())}`;
  return `${day}T${two(date.getHours())}${two(date.getMinutes())}00`;
}

/** `date` as iCalendar writes a moment in UTC. */
function utcStamp(date: Date): string {
  return `${date.toISOString().slice(0, 19).replaceAll(/[-:]/g, '')}Z`;
}

/**
 * A calendar file with one event that repeats every day at `time` (`HH:MM`,
 * this device's clock), from the next time that comes after `now`. The
 * calendar app then does the reminding.
 */
export function reminderIcs(time: string, now: Date): string {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const start = new Date(now);
  start.setHours(hours, minutes, 0, 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Open Lang//Nhac hoc//VI',
    'BEGIN:VEVENT',
    // The same id each time, so a new file replaces the reminder.
    'UID:nhac-hoc@open-lang',
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${localStamp(start)}`,
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Học tiếng Anh với Open Lang',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Học tiếng Anh với Open Lang',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
