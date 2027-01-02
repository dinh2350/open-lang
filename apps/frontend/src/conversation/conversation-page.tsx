import { Banner } from '@astryxdesign/core/Banner';
import { Stack } from '@astryxdesign/core/Stack';
import { type LessonMode, lessonsOf } from '@open-lang/shared';
import type { Room } from 'livekit-client';
import { useRef, useState } from 'react';
import { type Tutor, useTutor } from '@/avatar/use-tutor';
import { useHabit } from '@/habit/use-habit';
import {
  type ConversationFailure,
  ConversationSession,
} from './conversation-session';
import { StartPanel } from './start-panel';
import { useTalkTime } from './use-talk-time';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';
import { countLessons } from '@/lessons/lesson-count';
import { PracticeCard } from '@/lessons/practice-card';
import { PathQuestions } from '@/lessons/path-questions';
import { useLearningPath } from '@/lessons/use-learning-path';
import { useLessonHistory } from '@/lessons/use-lesson-history';
import { useNextLesson } from '@/lessons/use-next-lesson';

interface ConversationPageProps {
  /** The lesson the Member opened, which Bắt đầu starts instead of the next. */
  readonly lesson?: ChosenLesson;
  /** The lesson the Member opened is still loading. */
  readonly isLessonLoading?: boolean;
  /** The LiveKit Room each Conversation connects through, one at a time. */
  readonly room: Room;
  /**
   * How long a Conversation waits for the Agent to join and start listening
   * before it shows "Gia sư không sẵn sàng" and ends.
   */
  readonly agentJoinTimeoutMilliseconds: number;
  /**
   * Called with the name of the Conversation's Room once the Member ended the
   * Conversation and left the Room.
   */
  readonly onEnded: (roomName: string) => void;
}

const failureMessages: Record<ConversationFailure, string> = {
  'microphone-denied':
    'Gia sư không nghe được bạn vì quyền dùng micro đang bị chặn. Hãy cho phép micro cho trang này trong cài đặt trình duyệt, rồi bấm Bắt đầu.',
  'start-failed': 'Không bắt đầu được buổi học. Bấm Bắt đầu để thử lại.',
  'agent-unavailable':
    'Gia sư không sẵn sàng nên buổi học đã kết thúc. Bấm Bắt đầu để thử lại.',
  'talk-time-used-up': 'Bạn đã nói hết giờ hôm nay. Mai quay lại nhé.',
};

/**
 * The Member presses Bắt đầu, or another button of the Start panel, to begin a
 * Conversation with the tutor in a new private room; Kết thúc leaves it. The
 * Conversation's session exists only from then on, so nothing asks for a Room
 * Token before.
 */
export function ConversationPage({
  room,
  lesson,
  isLessonLoading = false,
  agentJoinTimeoutMilliseconds,
  onEnded,
}: ConversationPageProps) {
  // The Conversation that is running, or has just failed; a new number tells
  // a new Conversation from the last.
  const [attempt, setAttempt] = useState<number | null>(null);
  const [failure, setFailure] = useState<ConversationFailure | null>(null);
  const tutor = useTutor();
  // What was started stays the same until the next start, even when the lesson
  // that is next changes meanwhile.
  const [started, setStarted] = useState<{
    readonly mode: LessonMode;
    readonly lesson?: ChosenLesson;
  }>({ mode: 'lesson' });
  // Set from the press until the Conversation fails or ends, so a second
  // press cannot start a second Conversation, even before the next render.
  const running = useRef(false);

  function start(mode: LessonMode, chosen?: ChosenLesson): void {
    if (running.current) {
      return;
    }
    running.current = true;
    setStarted({ mode, lesson: chosen });
    setFailure(null);
    setAttempt((previous) => (previous ?? 0) + 1);
  }

  function fail(reason: ConversationFailure): void {
    running.current = false;
    setFailure(reason);
  }

  /** A Conversation that never joined its room has no Report to show. */
  function end(roomName: string | null): void {
    running.current = false;
    setAttempt(null);
    if (roomName !== null) {
      onEnded(roomName);
    }
  }

  // The running Conversation fills the screen itself; the Start panel, and
  // the alert of a Conversation that failed, are a page.
  return (
    <main>
      {attempt !== null && (
        <ConversationSession
          key={attempt}
          mode={started.mode}
          character={tutor.character}
          lesson={started.lesson}
          room={room}
          agentJoinTimeoutMilliseconds={agentJoinTimeoutMilliseconds}
          onFailed={fail}
          onEnded={end}
        />
      )}
      {(attempt === null || failure !== null) && (
        <Stack className="start-screen" align="center" gap={6}>
          {failure !== null && (
            <Banner
              status="error"
              role="alert"
              title={failureMessages[failure]}
            />
          )}
          <StartScreen
            tutor={tutor}
            lesson={lesson}
            isLessonLoading={isLessonLoading}
            onStart={start}
          />
        </Stack>
      )}
    </main>
  );
}

/**
 * The Start panel with what is known of the Member's habit. One who has not
 * chosen a path is asked first, unless they opened a lesson.
 */
function StartScreen({
  tutor,
  lesson: opened,
  isLessonLoading,
  onStart,
}: {
  readonly tutor: Tutor;
  readonly lesson: ChosenLesson | undefined;
  readonly isLessonLoading: boolean;
  readonly onStart: (mode: LessonMode, lesson?: ChosenLesson) => void;
}) {
  const chosen = useLearningPath();
  const { path, isUnchosen, choose, hasSaveFailed } = chosen;
  const talkSecondsLeft = useTalkTime();
  const { next, isLoading } = useNextLesson(chosen);
  const { history, isLoading: isHistoryLoading } = useLessonHistory(path);
  const left = opened === undefined ? 0 : history.leftOf(opened.id);
  // With no sentence left, the Member has the whole lesson again.
  const lesson = opened && {
    ...opened,
    onlyMissing: opened.onlyMissing === true && left > 0,
  };
  const isLeftLoading = opened?.onlyMissing === true && isHistoryLoading;
  const toStart = lesson ?? (next === 'all-done' ? undefined : next);
  const isAsking =
    isUnchosen &&
    path !== undefined &&
    lesson === undefined &&
    !isLessonLoading;
  return (
    <StartPanel
      questions={
        isAsking && (
          <PathQuestions
            paths={chosen.mainPaths}
            onChoose={choose}
            onSkip={() => {
              choose(path.slug);
            }}
          />
        )
      }
      hasPathSaveFailed={hasSaveFailed}
      tutor={tutor}
      lesson={lesson}
      onStart={onStart}
      next={next}
      saidSoFar={toStart && history.saidSoFar(toStart.id)}
      left={left}
      isLoading={
        isLessonLoading || isLeftLoading || (lesson === undefined && isLoading)
      }
      talkSecondsLeft={talkSecondsLeft}
      practice={
        lesson === undefined &&
        talkSecondsLeft !== 0 && (
          <PracticeCard
            onStart={(practice) => {
              onStart('lesson', practice);
            }}
          />
        )
      }
      pathProgress={
        path && {
          title: path.title,
          ...countLessons(lessonsOf(path), history),
        }
      }
      {...useHabit()}
    />
  );
}
