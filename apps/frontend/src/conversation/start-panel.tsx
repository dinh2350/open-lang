import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { Lesson, LessonMode } from '@open-lang/shared';
import { CharacterPicker } from '@/avatar/character-picker';
import type { Tutor } from '@/avatar/use-tutor';
import { Reminder } from '@/habit/reminder';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';
import './start-panel.css';

const MAXIMUM_WIDTH = 460;
/** After this many days without a lesson, a review comes first. */
const BREAK_DAYS = 3;

interface StartPanelProps {
  /** Who teaches, and how to choose another. */
  readonly tutor: Tutor;
  /** The lesson of the path that Bắt đầu starts, when one was opened. */
  readonly lesson?: ChosenLesson;
  /** The next lesson of the office path, or that all are done. */
  readonly next?: Lesson | 'all-done';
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

function NextLesson({ next }: { readonly next: Lesson | 'all-done' }) {
  if (next === 'all-done') {
    return (
      <Link href="/lessons" className="start-next">
        Bạn đã xong lộ trình. Chọn bài để ôn lại
      </Link>
    );
  }
  return (
    <Link href={`/?lesson=${next.id}`} className="start-next">
      {`Bài tiếp theo: ${next.title}`}
    </Link>
  );
}

/**
 * Where the Member starts a Conversation with the tutor: who
 * teaches, Bắt đầu, the next lesson of the path, then a review when something is due, and a level check.
 */
export function StartPanel({
  tutor,
  onStart,
  lesson,
  next,
  streak = 0,
  daysAway = null,
  canReview = false,
  xp = 0,
  isNew = false,
}: StartPanelProps) {
  const points = xp > 0 ? ` · ${String(xp)} XP` : '';
  const afterBreak = canReview && daysAway !== null && daysAway >= BREAK_DAYS;
  return (
    <Stack className="start-card" gap={4} width="100%" maxWidth={MAXIMUM_WIDTH}>
      <CharacterPicker {...tutor} />
      <Stack gap={2} align="center">
        <Heading level={1} justify="center">
          Gia sư tiếng Anh của bạn
        </Heading>
        <Text as="p" color="secondary" justify="center">
          Bấm Bắt đầu, rồi nói điều bạn cần: một từ, một câu, hay cả đoạn.
        </Text>
        {lesson !== undefined && (
          <Stack className="start-lesson" gap={1} align="center">
            <Text as="p" weight="bold" justify="center">
              {`Bài: ${lesson.title}`}
            </Text>
            <Text as="p" justify="center">
              {lesson.goal}
            </Text>
          </Stack>
        )}
        {streak > 0 && (
          <p className="start-streak">
            {`Chuỗi ngày học: ${String(streak)} ngày${points}`}
          </p>
        )}
        {isNew && (
          <Text as="p" justify="center">
            Mới bắt đầu? Hãy kiểm tra trình độ trước.
          </Text>
        )}
        {afterBreak && (
          <Text as="p" justify="center">
            {`Bạn nghỉ ${String(daysAway)} ngày rồi. Ôn lại một chút trước nhé.`}
          </Text>
        )}
      </Stack>
      <Button
        label="Bắt đầu"
        size="lg"
        variant={afterBreak ? 'secondary' : 'primary'}
        icon={<Icon icon="microphone" />}
        onClick={() => {
          onStart('lesson');
        }}
      />
      {lesson === undefined && next !== undefined && <NextLesson next={next} />}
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
        variant="secondary"
        onClick={() => {
          onStart('assessment');
        }}
      />
      <Reminder />
    </Stack>
  );
}
