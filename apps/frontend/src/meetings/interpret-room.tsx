import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '@astryxdesign/core/Icon';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import {
  type MeetingDetail,
  meetingLanguage,
  type MeetingLine,
  type MeetingSpeaker,
} from '@open-lang/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { ControlButton } from '@/conversation/control-button';
import { useStickToBottom } from '@/conversation/use-stick-to-bottom';
import { useWakeLock } from '@/conversation/use-wake-lock';
import {
  EndIcon,
  FaceToFaceIcon,
  InterpretIcon,
  MicrophoneIcon,
  VoiceIcon,
  VoiceOffIcon,
} from '@/icons';
import { MEETING_PAGES } from './meeting-kinds';
import { inSentence } from './in-sentence';
import type { Hearing } from './interpreter';
import type { MicLevel } from './mic-level';
import { type RoomStatus, useInterpreter } from './use-interpreter';
import { useMeetingsApi } from './use-meetings-api';
import { useSavedTranscript } from './use-saved-transcript';
import { Transcript } from './transcript';
import { Waveform } from './waveform';
import './meeting-lines.css';
import './interpret-room.css';

/** What goes on besides listening; what is said meanwhile is kept. */
const STATUS_TEXT: Partial<Record<RoomStatus, string>> = {
  connecting: 'Đang kết nối, cứ nói đi…',
  reconnecting: 'Đang nối lại, cứ nói đi…',
};

const PROBLEMS: Partial<Record<RoomStatus, string>> = {
  'no-microphone':
    'App chưa dùng được mic. Hãy cho phép mic trong trình duyệt rồi bấm nói lại.',
  failed: 'Mất kết nối với phiên dịch. Kiểm tra mạng rồi bấm nói lại.',
};

/** What a side's half says in that side's own language. */
interface HalfWords {
  readonly language: string;
  readonly talk: string;
  readonly done: string;
  readonly listening: string;
}

const MY_WORDS: HalfWords = {
  language: 'vi',
  talk: 'Bấm để nói',
  done: 'Bấm khi nói xong',
  listening: 'Đang nghe…',
};

const newTranscript = (before: readonly MeetingLine[]) =>
  new Transcript(before);

/**
 * Interprets between the two sides of a table. Each has a half of the screen
 * in their own language, with a button to press when they speak.
 */
export function InterpretRoom({
  meeting,
}: {
  readonly meeting: MeetingDetail;
}) {
  const { id } = meeting;
  const { api, listKey, keyOf } = useMeetingsApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { transcript, lines, savedLines, hasSaveFailed } = useSavedTranscript(
    meeting,
    newTranscript,
  );
  // A talk to interpret always has one.
  const customer = meeting.language ?? 'en';
  const requestAccess = useCallback(() => api.openInterpreter(id), [api, id]);
  const { status, hearing, level, isVoiceOn, hear, pause, turnVoice } =
    useInterpreter({
      transcript,
      language: customer,
      requestAccess,
    });
  const [isFacing, setIsFacing] = useState(true);
  const [isAskingToEnd, setIsAskingToEnd] = useState(false);
  useWakeLock();

  const end = useMutation({
    mutationFn: async () => {
      await pause();
      // The last words may have come only now.
      if (transcript.current().length === 0) {
        await api.remove(id);
        return 'removed';
      }
      await savedLines.save();
      await api.end(id);
      return 'ended';
    },
    onSuccess: async (outcome) => {
      void queryClient.invalidateQueries({ queryKey: listKey, exact: true });
      if (outcome === 'removed') await navigate(MEETING_PAGES.interpret.href);
      else await queryClient.invalidateQueries({ queryKey: keyOf(id) });
    },
  });

  const { code, name, consent, talk, done, listening } =
    meetingLanguage(customer);
  const isAuto = hearing === 'both';
  const problem = PROBLEMS[status];
  const halfOf = (
    side: MeetingSpeaker,
    words: HalfWords,
    before: ReactNode,
  ) => (
    <Half
      side={side}
      words={words}
      lines={lines}
      before={before}
      hearing={hearing}
      level={level}
      isBusy={end.isPending}
      onHear={hear}
    />
  );
  return (
    <main className="conversation-screen interpret-room" data-facing={isFacing}>
      <VisuallyHidden as="h1">{meeting.title}</VisuallyHidden>
      {halfOf(
        'them',
        { language: code, talk, done, listening },
        <p className="interpret-consent">{consent}</p>,
      )}
      <div className="interpret-bar">
        <div
          className="interpret-controls"
          role="group"
          aria-label="Điều khiển phiên dịch"
        >
          <ControlButton
            label={isFacing ? 'Cùng chiều' : 'Đối diện'}
            icon={FaceToFaceIcon}
            onClick={() => {
              setIsFacing(!isFacing);
            }}
          />
          <ControlButton
            label={isVoiceOn ? 'Tắt đọc' : 'Đọc to'}
            icon={isVoiceOn ? VoiceIcon : VoiceOffIcon}
            tone={isVoiceOn ? 'plain' : 'off'}
            onClick={() => {
              turnVoice(!isVoiceOn);
            }}
          />
          <ControlButton
            label={isAuto ? 'Ngừng nghe' : 'Tự nghe'}
            icon={InterpretIcon}
            tone={isAuto ? 'main' : 'plain'}
            isPending={end.isPending}
            onClick={() => {
              hear(isAuto ? 'nobody' : 'both');
            }}
          />
          <ControlButton
            label="Xong"
            icon={EndIcon}
            tone="end"
            isPending={end.isPending}
            onClick={() => {
              if (lines.length === 0) end.mutate();
              else setIsAskingToEnd(true);
            }}
          />
        </div>
        <div role="status" className="interpret-status">
          {STATUS_TEXT[status]}
        </div>
        {problem !== undefined && (
          <Banner status="error" role="alert" title={problem} />
        )}
        {end.isError && (
          <Banner
            status="error"
            role="alert"
            title="Chưa kết thúc được. Hãy bấm Xong lần nữa."
          />
        )}
        {hasSaveFailed && !end.isError && (
          <Banner
            status="warning"
            title="Chưa lưu được câu mới nhất. App đang thử lại, đừng đóng trang."
          />
        )}
      </div>
      {halfOf(
        'me',
        MY_WORDS,
        <div className="interpret-hint">
          <p>{`Mời khách đọc câu ${inSentence(name)} ở nửa bên kia để xin phép.`}</p>
          <p>
            Khách đồng ý thì ai nói người đó bấm nút bên mình. App gửi giọng nói
            tới Google để dịch, chỉ lưu chữ.
          </p>
        </div>,
      )}
      <AlertDialog
        isOpen={isAskingToEnd}
        onOpenChange={setIsAskingToEnd}
        title="Kết thúc phiên dịch?"
        description="Lời hai bên vẫn được giữ lại. Bạn có thể nhờ app viết biên bản từ đó."
        cancelLabel="Dịch tiếp"
        actionLabel="Kết thúc"
        actionVariant="primary"
        onAction={() => {
          setIsAskingToEnd(false);
          end.mutate();
        }}
      />
    </main>
  );
}

/** One side's half: all they read and press, in their own language. */
function Half({
  side,
  words,
  lines,
  before,
  hearing,
  level,
  isBusy,
  onHear,
}: {
  readonly side: MeetingSpeaker;
  readonly words: HalfWords;
  readonly lines: readonly MeetingLine[];
  /** What stands there until something is said. */
  readonly before: ReactNode;
  readonly hearing: Hearing;
  readonly level: MicLevel;
  readonly isBusy: boolean;
  readonly onHear: (hearing: Hearing) => void;
}) {
  const { ref } = useStickToBottom(lines, true);
  const isMyTurn = hearing === side;
  return (
    <section
      className="interpret-half"
      data-side={side}
      aria-label={side === 'me' ? 'Phía bạn' : 'Phía khách'}
      lang={words.language}
    >
      <div className="interpret-said" ref={ref}>
        {lines.length === 0 && before}
        {lines.map((line) => (
          <p key={line.id} data-own={line.speaker === side}>
            {line.speaker === side ? line.original : line.translated}
          </p>
        ))}
      </div>
      {hearing === 'both' ? (
        <p className="interpret-listening">
          {words.listening}
          <Waveform level={level} />
        </p>
      ) : (
        <button
          type="button"
          className="interpret-talk"
          aria-pressed={isMyTurn}
          disabled={isBusy}
          onClick={() => {
            onHear(isMyTurn ? 'nobody' : side);
          }}
        >
          {isMyTurn ? (
            <Waveform level={level} />
          ) : (
            <Icon icon={MicrophoneIcon} />
          )}
          {isMyTurn ? words.done : words.talk}
        </button>
      )}
    </section>
  );
}
