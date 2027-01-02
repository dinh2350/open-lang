import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { LessonMode } from '@open-lang/shared';
import { type ReactNode, useId } from 'react';
import { CharacterPicker, TutorPortrait } from '@/avatar/character-picker';
import type { Tutor } from '@/avatar/use-tutor';
import type { WeekDay } from '@/habit/streak';
import { Reminder } from '@/habit/reminder';
import {
  ChatIcon,
  LevelIcon,
  ListenIcon,
  PhraseIcon,
  QuizIcon,
  RepeatIcon,
  WordIcon,
} from '@/icons';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';
import type { SaidSoFar } from '@/lessons/use-lesson-history';
import type { NextLesson } from '@/lessons/use-next-lesson';
import { Activity } from './activity';
import { HabitCard, PathCard, type PathProgress } from './habit-card';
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
  /** How many of its sentences are left, when it is a practice of those. */
  readonly left?: number;
  /** Which lesson Bắt đầu starts is not known yet. */
  readonly isLoading?: boolean;
  /** How long the Member may still talk today; null for no limit. */
  readonly talkSecondsLeft?: number | null;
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
  /** The days of this week, and which had a lesson. */
  readonly week?: readonly WeekDay[];
  /** The practice of a mistake that keeps coming back, when there is one. */
  readonly practice?: ReactNode;
  /** How much of the path is done. */
  readonly pathProgress?: PathProgress;
}

/**
 * Where the Member starts a Conversation with the tutor. First the one thing
 * to do: Bắt đầu, for the opened or the next lesson of the path, and a review
 * when something is due. Then who teaches, what else there is to do, and at
 * the side how their days of study and the path are going.
 */
export function StartPanel({
  tutor,
  onStart,
  lesson,
  next,
  saidSoFar,
  left,
  questions = false,
  hasPathSaveFailed = false,
  isLoading = false,
  talkSecondsLeft = null,
  streak = 0,
  daysAway = null,
  canReview = false,
  xp = 0,
  isNew = false,
  week = [],
  practice,
  pathProgress,
}: StartPanelProps) {
  const toStart = lesson ?? (next === 'all-done' ? undefined : next);
  const canTalk = talkSecondsLeft !== 0;
  if (questions !== false) {
    return (
      <Stack
        className="start-card"
        gap={4}
        width="100%"
        maxWidth={MAXIMUM_WIDTH}
      >
        <Stack align="center">
          <TutorPortrait character={tutor.character} />
        </Stack>
        <CharacterPicker {...tutor} />
        <Heading level={1} justify="center">
          Gia sư tiếng Anh của bạn
        </Heading>
        {questions}
      </Stack>
    );
  }
  return (
    <div className="start-page">
      <div className="start-main">
        <section className="start-hero">
          <div className="start-hero-text">
            <h1 className="start-eyebrow">Gia sư tiếng Anh của bạn</h1>
            <LessonToStart
              lesson={toStart}
              isOpened={lesson !== undefined}
              isLoading={isLoading}
              saidSoFar={saidSoFar}
              left={left}
            />
            <Starts
              canReview={canReview}
              daysAway={daysAway}
              canTalk={canTalk}
              isLoading={isLoading}
              onStart={(mode) => {
                if (mode === 'lesson') onStart(mode, toStart);
                else onStart(mode);
              }}
            />
            {talkSecondsLeft !== null && (
              <p className="start-goal">{talkTimeLine(talkSecondsLeft)}</p>
            )}
          </div>
          <TutorPortrait character={tutor.character} />
        </section>
        {practice}
        {hasPathSaveFailed && (
          <Text as="p" role="alert">
            Chưa lưu được lộ trình này. Bạn vẫn học được, nhưng lần sau có thể
            phải chọn lại.
          </Text>
        )}
        {lesson === undefined && next === 'all-done' && (
          <Link href="/lessons" className="start-next">
            Bạn đã học hết lộ trình. Chọn lộ trình tiếp theo
          </Link>
        )}
        <div className="start-tile start-tutors">
          <CharacterPicker {...tutor} />
        </div>
        <Activities
          canTalkFreely={isLoading || toStart !== undefined}
          canTalk={canTalk}
          isNew={isNew}
          onStart={onStart}
        />
      </div>
      <aside className="start-side" aria-label="Thói quen học">
        <HabitCard streak={streak} xp={xp} week={week} />
        {pathProgress !== undefined && <PathCard {...pathProgress} />}
        <div className="start-tile start-reminder">
          <Reminder />
        </div>
      </aside>
    </div>
  );
}

/** How long the Member may still talk today, and what to do without any. */
function talkTimeLine(secondsLeft: number): string {
  if (secondsLeft === 0) {
    return 'Bạn đã nói hết giờ hôm nay. Mai quay lại nhé. Bạn vẫn nghe và chép, học từ và làm đố được.';
  }
  return secondsLeft < 60
    ? 'Hôm nay còn dưới 1 phút nói chuyện.'
    : `Hôm nay còn ${String(Math.floor(secondsLeft / 60))} phút nói chuyện.`;
}

/** What Bắt đầu starts: the lesson and its goal, or how a free talk goes. */
function LessonToStart({
  lesson,
  isOpened,
  isLoading,
  saidSoFar,
  left,
}: {
  readonly lesson: ChosenLesson | undefined;
  /** The Member opened it, rather than it being the next one. */
  readonly isOpened: boolean;
  readonly isLoading: boolean;
  readonly saidSoFar: SaidSoFar | undefined;
  readonly left: number | undefined;
}) {
  if (lesson === undefined) {
    return (
      <p className="start-goal">
        {isLoading
          ? 'Đang tìm bài tiếp theo…'
          : 'Bấm Bắt đầu, rồi nói điều bạn cần: một từ, một câu, hay cả đoạn.'}
      </p>
    );
  }
  if (lesson.onlyMissing === true) {
    return (
      <>
        <p className="start-title">{`Học nốt: ${lesson.title}`}</p>
        <p className="start-goal">
          {`Còn ${String(left)} câu bạn chưa tự nói được.`}
        </p>
      </>
    );
  }
  return (
    <>
      <p className="start-title">
        {`${isOpened ? 'Bài' : 'Bài tiếp theo'}: ${lesson.title}`}
      </p>
      <p className="start-goal">
        {saidSoFar === undefined
          ? lesson.goal
          : `Bạn đã tự nói được ${String(saidSoFar.said)}/${String(saidSoFar.of)} câu. Học tiếp nhé.`}
      </p>
    </>
  );
}

/** Bắt đầu and Ôn lại, the review first after a break. */
function Starts({
  canReview,
  daysAway,
  canTalk,
  isLoading,
  onStart,
}: {
  readonly canReview: boolean;
  readonly daysAway: number | null;
  /** There is talk time left today. */
  readonly canTalk: boolean;
  /** Which lesson comes is not known yet. */
  readonly isLoading: boolean;
  readonly onStart: (mode: 'lesson' | 'review') => void;
}) {
  const afterBreak = canReview && daysAway !== null && daysAway >= BREAK_DAYS;
  return (
    <>
      {afterBreak && (
        <p className="start-goal">
          {`Bạn nghỉ ${String(daysAway)} ngày rồi. Ôn lại một chút trước nhé.`}
        </p>
      )}
      <div className="start-buttons">
        <Button
          label="Bắt đầu"
          size="lg"
          className={afterBreak ? 'on-hero-quiet' : 'on-hero'}
          icon={<Icon icon="microphone" />}
          isDisabled={isLoading || !canTalk}
          onClick={() => {
            onStart('lesson');
          }}
        />
        {canReview && (
          <Button
            label="Ôn lại"
            size="lg"
            className={afterBreak ? 'on-hero' : 'on-hero-quiet'}
            isDisabled={!canTalk}
            onClick={() => {
              onStart('review');
            }}
          />
        )}
      </div>
    </>
  );
}

/** Everything there is to do besides the lesson, by voice first. */
function Activities({
  canTalkFreely,
  canTalk,
  isNew,
  onStart,
}: {
  /** Bắt đầu starts a lesson, so a free talk needs a card of its own. */
  readonly canTalkFreely: boolean;
  /** There is talk time left today. */
  readonly canTalk: boolean;
  readonly isNew: boolean;
  readonly onStart: (mode: LessonMode) => void;
}) {
  const headingId = useId();
  return (
    <section className="start-activities" aria-labelledby={headingId}>
      <Heading level={2} id={headingId}>
        Thực hành thêm
      </Heading>
      <div className="activity-grid">
        {canTalkFreely && (
          <Activity
            title="Nói chuyện tự do"
            note="Nói về điều bạn muốn"
            icon={ChatIcon}
            tint="blue"
            isDisabled={!canTalk}
            onStart={() => {
              onStart('lesson');
            }}
          />
        )}
        <Activity
          title="Nói lại 3 lần"
          note="Một chuyện, mỗi lần nhanh hơn"
          icon={RepeatIcon}
          tint="orange"
          isDisabled={!canTalk}
          onStart={() => {
            onStart('retell');
          }}
        />
        <Activity
          title="Kiểm tra trình độ"
          note={
            isNew
              ? 'Mới bắt đầu? Làm bài này trước'
              : 'Trò chuyện ngắn, có điểm'
          }
          icon={LevelIcon}
          tint="purple"
          isDisabled={!canTalk}
          onStart={() => {
            onStart('assessment');
          }}
        />
        <Activity
          title="Nghe và chép"
          note="Nghe câu rồi gõ lại"
          icon={ListenIcon}
          tint="green"
          href="/listening"
        />
        <Activity
          title="Kho từ"
          note="Từ hay gặp ở chỗ làm"
          icon={WordIcon}
          tint="blue"
          href="/words"
        />
        <Activity
          title="Làm đố"
          note="Ôn khi không tiện nói"
          icon={QuizIcon}
          tint="orange"
          href="/quiz"
        />
        <Activity
          title="Hỏi gia sư"
          note="Gõ câu hỏi, nhận trả lời"
          icon={PhraseIcon}
          tint="purple"
          href="/chat"
        />
      </div>
    </section>
  );
}
