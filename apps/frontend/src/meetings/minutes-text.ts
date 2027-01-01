import type { MeetingDetail, MeetingTask } from '@open-lang/shared';
import { formatDate } from '@/conversations/conversation-format';

/** Who does a task and by when, as far as it was said. */
export function taskDetails({ owner, due }: MeetingTask): string {
  return [`Ai làm: ${owner ?? 'chưa rõ'}`, `Hạn: ${due ?? 'chưa rõ'}`].join(
    ' · ',
  );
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
  const textOf = ({ text }: { readonly text: string }) => text;
  return [
    `${title} (${formatDate(createdAt)})`,
    '',
    minutes.summary,
    ...part(
      'Việc cần làm',
      minutes.tasks.map((task) => `${task.text} (${taskDetails(task)})`),
    ),
    ...part('Đã quyết định', minutes.decisions.map(textOf)),
    ...part('Ý chính', minutes.keyPoints.map(textOf)),
    ...part('Còn bỏ ngỏ', minutes.openQuestions.map(textOf)),
  ].join('\n');
}
