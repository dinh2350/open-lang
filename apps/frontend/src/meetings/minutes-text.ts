import type { MeetingDetail, MeetingTask } from '@open-lang/shared';
import { formatDate } from '@/conversations/conversation-format';
import { titleOf } from './meeting-kinds';

/** A task with who does it and by when, as far as it is known. */
function taskText({ text, owner, due }: MeetingTask): string {
  const details = [
    ...(owner === null ? [] : [`Ai làm: ${owner}`]),
    ...(due === null ? [] : [`Hạn: ${due}`]),
  ];
  return details.length === 0 ? text : `${text} (${details.join(' · ')})`;
}

/** The minutes as plain text, to paste into a chat or an email. */
export function minutesText({
  title,
  createdAt,
  minutes,
}: Pick<MeetingDetail, 'title' | 'createdAt' | 'minutes'>): string {
  if (minutes === null) return '';
  const part = (heading: string, items: readonly string[]) =>
    items.length === 0
      ? []
      : ['', heading, ...items.map((item) => `- ${item}`)];
  return [
    `${titleOf({ title })} (${formatDate(createdAt)})`,
    '',
    minutes.summary,
    ...minutes.sections.flatMap(({ heading, points }) =>
      part(
        heading,
        points.map(({ text }) => text),
      ),
    ),
    ...part('Việc cần làm', minutes.tasks.map(taskText)),
  ].join('\n');
}
