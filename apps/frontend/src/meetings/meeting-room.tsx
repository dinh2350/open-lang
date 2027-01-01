import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import {
  MEETING_LIMITS,
  type MeetingDetail,
  meetingLanguage,
  type MeetingLine,
  type MeetingSpeaker,
} from '@open-lang/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ControlButton } from '@/conversation/control-button';
import { useStickToBottom } from '@/conversation/use-stick-to-bottom';
import { useWakeLock } from '@/conversation/use-wake-lock';
import {
  EndIcon,
  FaceToFaceIcon,
  MicrophoneIcon,
  NotebookIcon,
  PauseIcon,
  VoiceIcon,
  VoiceOffIcon,
} from '@/icons';
import { Elapsed, spokenSeconds } from './elapsed';
import { inSentence } from './in-sentence';
import { MeetingLines } from './meeting-lines';
import type { MicLevel } from './mic-level';
import { SavedLines } from './saved-lines';
import { Transcript } from './transcript';
import { type RoomStatus, useInterpreter } from './use-interpreter';
import { useMeetingsApi } from './use-meetings-api';
import { Waveform } from './waveform';
import './meeting-room.css';

/** How often what is new is saved. */
const SAVE_MILLISECONDS = 3000;

const STATUS_TEXT: Record<RoomStatus, string> = {
  idle: 'Chưa bắt đầu',
  connecting: 'Đang kết nối…',
  live: 'Đang nghe và dịch',
  reconnecting: 'Mất kết nối, đang nối lại…',
  paused: 'Đang tạm dừng, mic đã tắt',
  'no-microphone': 'Mic chưa mở được',
  failed: 'Phiên dịch đã dừng',
};

const PROBLEMS: Partial<Record<RoomStatus, string>> = {
  'no-microphone':
    'App chưa dùng được mic. Hãy cho phép mic trong trình duyệt rồi bấm Dịch tiếp.',
  failed:
    'Không nối được với phiên dịch. Lời đã dịch vẫn còn. Kiểm tra mạng rồi bấm Dịch tiếp.',
};

/** Whether the interpreter runs, or is on its way. */
const isRunning = (status: RoomStatus) =>
  status === 'connecting' || status === 'live' || status === 'reconnecting';

/** The room of a Meeting: what is said and its translation, as it is said. */
export function MeetingRoom({ meeting }: { readonly meeting: MeetingDetail }) {
  const { id } = meeting;
  const { api, listKey, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  const [transcript] = useState(() => new Transcript(meeting.lines));
  const [savedLines] = useState(
    () =>
      new SavedLines(meeting.lines, transcript.current, (lines) =>
        api.saveLines(id, lines),
      ),
  );
  const lines = useSyncExternalStore(transcript.subscribe, transcript.current);
  const requestAccess = useCallback(() => api.openInterpreter(id), [api, id]);
  const { status, level, isVoiceOn, start, pause, turnVoice } = useInterpreter(
    transcript,
    meeting.language,
    requestAccess,
  );
  const [notes, setNotes] = useState(meeting.notes);
  const [areNotesOpen, setAreNotesOpen] = useState(false);
  const [isFaceToFace, setIsFaceToFace] = useState(false);
  const [isAskingToEnd, setIsAskingToEnd] = useState(false);
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  useWakeLock();

  useEffect(() => {
    const timer = setInterval(() => {
      savedLines.save().then(
        () => {
          setHasSaveFailed(false);
        },
        (error: unknown) => {
          console.warn('The lines are not saved yet:', error);
          setHasSaveFailed(true);
        },
      );
    }, SAVE_MILLISECONDS);
    return () => {
      clearInterval(timer);
    };
  }, [savedLines]);

  const saveNotes = useMutation({
    mutationFn: () => api.saveNotes(id, notes),
  });
  const end = useMutation({
    mutationFn: async () => {
      await pause();
      // Both must be there before the minutes are written from them.
      await savedLines.save();
      await api.saveNotes(id, notes);
      await api.end(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listKey, exact: true });
      return queryClient.invalidateQueries({ queryKey: keyOf(id) });
    },
  });

  const language = meetingLanguage(meeting.language);
  const problem = PROBLEMS[status];
  const hasStarted = status !== 'idle' || lines.length > 0;
  return (
    <main className="conversation-screen meeting-room">
      <header className="meeting-head">
        <Heading level={1}>{meeting.title}</Heading>
        <span className="meeting-pair">
          <span data-side="them" lang={language.code}>
            {language.native}
          </span>
          <span data-side="me">Việt</span>
        </span>
      </header>
      {problem !== undefined && (
        <Banner status="error" role="alert" title={problem} />
      )}
      {end.isError && (
        <Banner
          status="error"
          role="alert"
          title="Chưa kết thúc được. Hãy bấm Kết thúc lần nữa."
        />
      )}
      {(hasSaveFailed || saveNotes.isError) && !end.isError && (
        <Banner
          status="warning"
          title="Chưa lưu được phần mới nhất. App đang thử lại, đừng đóng trang."
        />
      )}
      <div className="meeting-body">
        {hasStarted ? (
          <Said
            meeting={meeting}
            lines={lines}
            isFaceToFace={isFaceToFace}
            isListening={status === 'live'}
            level={level}
          />
        ) : (
          <BeforeStart meeting={meeting} onStart={start} />
        )}
        {areNotesOpen && (
          <section className="meeting-notes" aria-label="Ghi chú của bạn">
            <TextArea
              label="Ghi chú của bạn"
              description="Gạch vài chữ là đủ. Biên bản sẽ bổ sung từ lời đã nói."
              width="100%"
              rows={4}
              value={notes}
              onChange={(typed) => {
                setNotes(typed.slice(0, MEETING_LIMITS.notes));
              }}
              onBlur={() => {
                saveNotes.mutate();
              }}
            />
          </section>
        )}
      </div>
      {hasStarted && (
        <div className="meeting-dock">
          <div className="meeting-strip">
            <div role="status" className="meeting-status" data-status={status}>
              {STATUS_TEXT[status]}
            </div>
            {!isFaceToFace && <Waveform level={level} />}
            <Elapsed
              from={spokenSeconds(meeting.lines)}
              isRunning={status === 'live'}
            />
          </div>
          <div
            className="meeting-controls"
            role="group"
            aria-label="Điều khiển cuộc họp"
          >
            <ControlButton
              label={isFaceToFace ? 'Song ngữ' : 'Đối diện'}
              icon={FaceToFaceIcon}
              onClick={() => {
                setIsFaceToFace(!isFaceToFace);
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
            {isRunning(status) ? (
              <ControlButton
                label="Tạm dừng"
                icon={PauseIcon}
                tone="main"
                onClick={() => void pause()}
              />
            ) : (
              <ControlButton
                label="Dịch tiếp"
                icon={MicrophoneIcon}
                tone="main"
                isPending={end.isPending}
                onClick={start}
              />
            )}
            <ControlButton
              label="Ghi chú"
              icon={NotebookIcon}
              isExpanded={areNotesOpen}
              onClick={() => {
                setAreNotesOpen(!areNotesOpen);
              }}
            />
            <ControlButton
              label="Kết thúc"
              icon={EndIcon}
              tone="end"
              isPending={end.isPending}
              onClick={() => {
                setIsAskingToEnd(true);
              }}
            />
          </div>
        </div>
      )}
      <AlertDialog
        isOpen={isAskingToEnd}
        onOpenChange={setIsAskingToEnd}
        title="Kết thúc cuộc họp?"
        description="App sẽ viết biên bản. Sau đó bạn không dịch tiếp trong cuộc họp này được nữa."
        cancelLabel="Họp tiếp"
        actionLabel="Kết thúc và viết biên bản"
        actionVariant="primary"
        onAction={() => {
          setIsAskingToEnd(false);
          end.mutate();
        }}
      />
    </main>
  );
}

/** What to do before the microphone opens: ask the customer first. */
function BeforeStart({
  meeting,
  onStart,
}: {
  readonly meeting: MeetingDetail;
  readonly onStart: () => void;
}) {
  const { code, consent, name } = meetingLanguage(meeting.language);
  const [isTurned, setIsTurned] = useState(false);
  return (
    <div className="meeting-before">
      <Stack gap={1}>
        <Heading level={2}>Xin phép khách trước</Heading>
        <Text as="p" color="secondary">
          Đưa máy cho khách đọc câu này:
        </Text>
      </Stack>
      <blockquote
        className="meeting-consent"
        lang={code}
        data-turned={isTurned}
      >
        {consent}
      </blockquote>
      <Text as="p" type="supporting" color="secondary">
        Nghĩa là: xin phép dùng phiên dịch AI. Giọng nói được gửi tới Google để
        dịch. App chỉ lưu chữ, không lưu âm thanh.
      </Text>
      <div className="meeting-before-actions">
        <Button
          label="Khách đã đồng ý, bắt đầu"
          variant="primary"
          size="lg"
          onClick={onStart}
        />
        <Button
          label={isTurned ? 'Xoay lại' : 'Xoay cho khách đọc'}
          variant="secondary"
          size="lg"
          onClick={() => {
            setIsTurned(!isTurned);
          }}
        />
      </div>
      <Text as="p" type="supporting" color="secondary">
        {`Cứ nói tiếng Việt, app tự dịch sang ${inSentence(name)} và ngược lại. Nói từng người một, gần máy. Con số và tên riêng quan trọng thì nhắc lại một lần.`}
      </Text>
      <Link href="/meetings">Để sau</Link>
    </div>
  );
}

function Said({
  meeting,
  lines,
  isFaceToFace,
  isListening,
  level,
}: {
  readonly meeting: MeetingDetail;
  readonly lines: readonly MeetingLine[];
  readonly isFaceToFace: boolean;
  readonly isListening: boolean;
  readonly level: MicLevel;
}) {
  const { code, native, listening } = meetingLanguage(meeting.language);
  if (isFaceToFace) {
    return (
      <div className="meeting-facing">
        <Half
          reader="them"
          lines={lines}
          language={code}
          label="Phía khách"
          listening={isListening ? listening : undefined}
        />
        <div className="meeting-middle" aria-hidden>
          <span data-side="them">{native}</span>
          <Waveform level={level} />
          <span data-side="me">Tiếng Việt</span>
        </div>
        <Half
          reader="me"
          lines={lines}
          language="vi"
          label="Phía bạn"
          listening={isListening ? LISTENING : undefined}
        />
      </div>
    );
  }
  return (
    <Bilingual
      lines={lines}
      language={code}
      listening={isListening ? listening : undefined}
    />
  );
}

const LISTENING = 'Đang nghe…';

function Bilingual({
  lines,
  language,
  listening,
}: {
  readonly lines: readonly MeetingLine[];
  readonly language: string;
  /** What the customer reads while the app listens, if it does. */
  readonly listening: string | undefined;
}) {
  const { ref, isAtBottom, scrollToBottom } = useStickToBottom(lines, true);
  return (
    <div className="meeting-stage">
      <div className="meeting-scroll" ref={ref}>
        <MeetingLines lines={lines} language={language} isLive />
        {listening !== undefined && (
          <div
            className="meeting-listening"
            data-alone={lines.length === 0}
            aria-hidden
          >
            <span data-side="them" lang={language}>
              {listening}
            </span>
            <span data-side="me">{LISTENING}</span>
          </div>
        )}
      </div>
      {!isAtBottom && (
        <div className="meeting-newest">
          <Button
            label="Câu mới nhất"
            variant="primary"
            onClick={scrollToBottom}
          />
        </div>
      )}
    </div>
  );
}

/** One side's half of the screen, all in the language that side reads. */
function Half({
  reader,
  lines,
  language,
  label,
  listening,
}: {
  readonly reader: MeetingSpeaker;
  readonly lines: readonly MeetingLine[];
  readonly language: string;
  readonly label: string;
  /** What this side reads before anything was said. */
  readonly listening: string | undefined;
}) {
  const { ref } = useStickToBottom(lines, true);
  return (
    <section
      className="meeting-half"
      data-side={reader}
      aria-label={label}
      lang={language}
      ref={ref}
    >
      {lines.length === 0 && listening !== undefined && (
        <p data-own="true">{listening}</p>
      )}
      {lines.map((line) => (
        <p key={line.id} data-own={line.speaker === reader}>
          {line.speaker === reader ? line.original : line.translated}
        </p>
      ))}
    </section>
  );
}
