import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { type ComponentProps, useState } from 'react';
import { reminderIcs } from './reminder-ics';

type Time = NonNullable<ComponentProps<typeof TimeInput>['value']>;

const DEFAULT_TIME = '20:00' as Time;

/** Gives the browser the calendar file to save. */
function download(content: string): void {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/calendar;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nhac-hoc-open-lang.ics';
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Đặt lịch nhắc: the Member picks a time and gets a calendar file that
 * repeats every day, which their calendar app reminds them with.
 */
export function Reminder() {
  const [isOpen, setIsOpen] = useState(false);
  const [time, setTime] = useState<Time>(DEFAULT_TIME);
  if (!isOpen) {
    return (
      <Button
        label="Đặt lịch nhắc"
        variant="ghost"
        onClick={() => {
          setIsOpen(true);
        }}
      />
    );
  }
  return (
    <HStack gap={2} align="end" justify="center" wrap="wrap">
      <TimeInput
        label="Giờ nhắc"
        value={time}
        onChange={(value) => {
          setTime(value ?? DEFAULT_TIME);
        }}
      />
      <Button
        label="Tải file lịch"
        onClick={() => {
          download(reminderIcs(time, new Date()));
        }}
      />
    </HStack>
  );
}
