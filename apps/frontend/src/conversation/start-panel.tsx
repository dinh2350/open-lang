import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { LessonMode } from '@open-lang/shared';
import type { ReactNode } from 'react';
import { CharacterPicker } from '@/avatar/character-picker';
import type { Tutor } from '@/avatar/use-tutor';
import { Reminder } from '@/habit/reminder';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';
import type { SaidSoFar } from '@/lessons/use-lesson-history';
import type { NextLesson } from '@/lessons/use-next-lesson';
import './start-panel.css';

const MAXIMUM_WIDTH = 460;
/** After this many days without a lesson, a review comes first. */
const BREAK_DAYS = 3;

interface StartPanelProps {
  /** Who teaches, and how to choose another. */
  readonly tutor: Tutor;
  /** The lesson that was opened, which Bắt đầu starts. */
  readonly lesson?: ChosenLesson;
  /** Questions to answer before anything can start, instead of the rest. */
  readonly questions?: ReactNode;
  /** Whether the path just chosen is not kept for the next visit. */
  readonly hasPathSaveFailed?: boolean;
  /** The next lesson of the path, which it starts otherwise. */
  readonly next?: NextLesson;
  /** How much of the lesson Bắt đầu starts the Member said alone already. */
  readonly saidSoFar?: SaidSoFar;
  /** Which lesson Bắt đầu starts is not known yet. */
  readonly isLoading?: boolean;
  /** Called each time the Member asks for a Conversation of a kind. */
  readonly onStart: (mode: LessonMode, lesson?: ChosenLesson) => void;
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
 * Where the Member starts a Conversation with the tutor: who teaches, Bắt đầu
 * for the opened or the next lesson of the path, then a review when something
 * is due, a talk without a lesson, a level check, telling one thing three times,
 * and the dictation page.
 */
export function StartPanel({
  tutor,
  onStart,
  lesson,
  next,
  saidSoFar,
  questions = false,
  hasPathSaveFailed = false,
  isLoading = false,
  streak = 0,
  daysAway = null,
  canReview = false,
  xp = 0,
  isNew = false,
}: StartPanelProps) {
  const points = xp > 0 ? ` · ${String(xp)} XP` : '';
  const afterBreak = canReview && daysAway !== null && daysAway >= BREAK_DAYS;
  const toStart = lesson ?? (next === 'all-done' ? undefined : next);
  const canTalkFreely = isLoading || toStart !== undefined;
  if (questions !== false) {
    return (
      <Stack
        className="start-card"
        gap={4}
        width="100%"
        maxWidth={MAXIMUM_WIDTH}
      >
        <CharacterPicker {...tutor} />
        <Heading level={1} justify="center">
          Gia sư tiếng Anh của bạn
        </Heading>
        {questions}
      </Stack>
    );
  }
  return (
    <Stack className="start-card" gap={4} width="100%" maxWidth={MAXIMUM_WIDTH}>
      <CharacterPicker {...tutor} />
      <Stack gap={2} align="center">
        <Heading level={1} justify="center">
          Gia sư tiếng Anh của bạn
        </Heading>
        {!canTalkFreely && (
          <Text as="p" color="secondary" justify="center">
            Bấm Bắt đầu, rồi nói điều bạn cần: một từ, một câu, hay cả đoạn.
          </Text>
        )}
        {toStart !== undefined && (
          <Stack className="start-lesson" gap={1} align="center">
            <Text as="p" weight="bold" justify="center">
              {`${lesson === undefined ? 'Bài tiếp theo' : 'Bài'}: ${toStart.title}`}
            </Text>
            <Text as="p" justify="center">
              {saidSoFar === undefined
                ? toStart.goal
                : `Bạn đã tự nói được ${String(saidSoFar.said)}/${String(saidSoFar.of)} câu. Học tiếp nhé.`}
            </Text>
          </Stack>
        )}
        {hasPathSaveFailed && (
          <Text as="p" role="alert" justify="center">
            Chưa lưu được lộ trình này. Bạn vẫn học được, nhưng lần sau có thể
            phải chọn lại.
          </Text>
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
        isDisabled={isLoading}
        onClick={() => {
          onStart('lesson', toStart);
        }}
      />
      {lesson === undefined && next === 'all-done' && (
        <Link href="/lessons" className="start-next">
          Bạn đã xong lộ trình. Chọn lộ trình tiếp theo
        </Link>
      )}
      {canReview && (
        <Button
          label="Ôn lại"
          variant={afterBreak ? 'primary' : 'secondary'}
          onClick={() => {
            onStart('review');
          }}
        />
      )}
      <div className="start-others">
        {canTalkFreely && (
          <Button
            label="Nói chuyện tự do"
            variant="secondary"
            onClick={() => {
              onStart('lesson');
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
        <Button
          label="Nói lại 3 lần"
          variant="secondary"
          onClick={() => {
            onStart('retell');
          }}
        />
        <Button label="Nghe và chép" variant="secondary" href="/listening" />
      </div>
      <Reminder />
    </Stack>
  );
}
