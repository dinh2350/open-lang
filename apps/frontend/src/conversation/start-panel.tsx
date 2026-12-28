import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { LessonMode } from '@open-lang/shared';
import { Reminder } from '@/habit/reminder';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';

const MAXIMUM_WIDTH = 480;
/** After this many days without a lesson, a review comes first. */
const BREAK_DAYS = 3;

interface StartPanelProps {
  /** The lesson of the path that Bắt đầu starts, when one was opened. */
  readonly lesson?: ChosenLesson;
  /** Called each time the Member asks for a Conversation of a kind. */
  readonly onStart: (mode: LessonMode) => void;
  /** The days in a row with a lesson. */
  readonly streak?: number;
  /** The days since the last lesson; null before the first one. */
  readonly daysAway?: number | null;
  /** The points the Member has earned. */
  readonly xp?: number;
  /** The Member has had no lesson yet. */
  readonly isNew?: boolean;
  /** Whether something the tutor taught is due for review. */
  readonly canReview?: boolean;
}

/**
 * Where the Member starts a Conversation with the tutor: Bắt đầu, with
 * nothing to choose, then a review when something is due, and a level check.
 */
export function StartPanel({
  onStart,
  lesson,
  streak = 0,
  daysAway = null,
  canReview = false,
  xp = 0,
  isNew = false,
}: StartPanelProps) {
  const points = xp > 0 ? ` · ${String(xp)} XP` : '';
  const afterBreak = canReview && daysAway !== null && daysAway >= BREAK_DAYS;
  return (
    <Stack gap={6} width="100%" maxWidth={MAXIMUM_WIDTH}>
      <Stack gap={1}>
        <Heading level={1}>Gia sư tiếng Anh của bạn</Heading>
        <Text as="p" color="secondary">
          Bấm Bắt đầu, rồi nói điều bạn cần: một từ, một câu, hay cả đoạn.
        </Text>
        {lesson !== undefined && (
          <>
            <Text as="p" weight="bold">
              {`Bài: ${lesson.title}`}
            </Text>
            <Text as="p">{lesson.goal}</Text>
          </>
        )}
        {streak > 0 && (
          <Text as="p" weight="bold">
            {`Chuỗi ngày học: ${String(streak)} ngày${points}`}
          </Text>
        )}
        {isNew && <Text as="p">Mới bắt đầu? Hãy kiểm tra trình độ trước.</Text>}
        {afterBreak && (
          <Text as="p">
            {`Bạn nghỉ ${String(daysAway)} ngày rồi. Ôn lại một chút trước nhé.`}
          </Text>
        )}
      </Stack>
      <Button
        label="Bắt đầu"
        variant={afterBreak ? 'secondary' : 'primary'}
        icon={<Icon icon="microphone" />}
        onClick={() => {
          onStart('lesson');
        }}
      />
      {canReview && (
        <Button
          label="Ôn lại"
          variant={afterBreak ? 'primary' : 'secondary'}
          onClick={() => {
            onStart('review');
          }}
        />
      )}
      <Button
        label="Kiểm tra trình độ"
        variant="ghost"
        onClick={() => {
          onStart('assessment');
        }}
      />
      <Reminder />
    </Stack>
  );
}
