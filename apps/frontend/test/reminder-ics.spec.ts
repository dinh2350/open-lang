import { describe, expect, it } from 'vitest';
import { reminderIcs } from '@/habit/reminder-ics';

const NOON = new Date(2026, 11, 28, 12, 0);

describe('reminderIcs', () => {
  it('is one event that repeats every day', () => {
    const lines = reminderIcs('20:00', NOON).split('\r\n');

    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain('RRULE:FREQ=DAILY');
    expect(lines).toContain('SUMMARY:Học tiếng Anh với Open Lang');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
  });

  it('starts today when the time is still ahead', () => {
    expect(reminderIcs('20:00', NOON)).toContain(
      '\r\nDTSTART:20261228T200000\r\n',
    );
  });

  it('starts tomorrow when the time has passed, across a month end', () => {
    expect(reminderIcs('08:30', new Date(2026, 11, 31, 12))).toContain(
      '\r\nDTSTART:20270101T083000\r\n',
    );
  });

  it('ends every line with CRLF', () => {
    const file = reminderIcs('20:00', NOON);

    expect(file.endsWith('\r\n')).toBe(true);
    expect(file.replaceAll('\r\n', '')).not.toContain('\n');
  });
});
