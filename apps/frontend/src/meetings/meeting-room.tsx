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
import { inSentence } from './in-sentence';
import { MeetingLines } from './meeting-lines';
import { SavedLines } from './saved-lines';
import { Transcript } from './transcript';
import { type RoomStatus, useInterpreter } from './use-interpreter';
import { useMeetingsApi } from './use-meetings-api';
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
  const { status, isVoiceOn, start, pause, turnVoice } = useInterpreter(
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

  const problem = PROBLEMS[status];
  const hasStarted = status !== 'idle' || lines.length > 0;
  return (
    <main className="conversation-screen meeting-room">
      <header className="meeting-head">
        <Heading level={1}>{meeting.title}</Heading>
        <div role="status" className="meeting-status" data-status={status}>
          {STATUS_TEXT[status]}
        </div>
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
          <Said meeting={meeting} lines={lines} isFaceToFace={isFaceToFace} />
        ) : (
          <BeforeStart meeting={meeting} onStart={start} />
        )}
        {areNotesOpen && (
          <section className="meeting-notes" aria-label="Ghi chú của bạn">
            <TextArea
              label="Ghi chú của bạn"
              description="Gạch vài chữ là đủ. Biên bản sẽ bổ sung từ lời đã nói."
              width="100%"
              rows={6}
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
        <div
          className="meeting-controls"
          role="group"
          aria-label="Điều khiển cuộc họp"
        >
          {isRunning(status) ? (
            <ControlButton
              label="Tạm dừng"
              icon={PauseIcon}
              onClick={() => void pause()}
            />
          ) : (
            <ControlButton
              label="Dịch tiếp"
              icon={MicrophoneIcon}
              isPending={end.isPending}
              onClick={start}
            />
          )}
          <ControlButton
            label={isVoiceOn ? 'Tắt đọc' : 'Đọc to'}
            icon={isVoiceOn ? VoiceIcon : VoiceOffIcon}
            tone={isVoiceOn ? 'plain' : 'off'}
            onClick={() => {
              turnVoice(!isVoiceOn);
            }}
          />
          <ControlButton
            label={isFaceToFace ? 'Song ngữ' : 'Đối diện'}
            icon={FaceToFaceIcon}
            onClick={() => {
              setIsFaceToFace(!isFaceToFace);
            }}
          />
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
  return (
    <div className="panel meeting-before">
      <Stack gap={4}>
        <Heading level={2}>Xin phép khách trước</Heading>
        <Text as="p">
          Giọng nói của mọi người được gửi tới Google để dịch. App chỉ lưu chữ,
          không lưu âm thanh. Bạn có thể đưa khách đọc câu này:
        </Text>
        <blockquote className="meeting-consent" lang={code}>
          {consent}
        </blockquote>
        <Text as="p" type="supporting" color="secondary">
          {`Nói tiếng Việt, app dịch sang ${inSentence(name)}, và ngược lại. Nói từng người một, gần máy. Máy có thể nghe sai tên riêng và con số, nên hãy nhắc lại những điều quan trọng.`}
        </Text>
        <Button
          label="Khách đã đồng ý, bắt đầu"
          variant="primary"
          size="lg"
          onClick={onStart}
        />
        <Link href="/meetings">Để sau</Link>
      </Stack>
    </div>
  );
}

function Said({
  meeting,
  lines,
  isFaceToFace,
}: {
  readonly meeting: MeetingDetail;
  readonly lines: readonly MeetingLine[];
  readonly isFaceToFace: boolean;
}) {
  const { code } = meetingLanguage(meeting.language);
  if (isFaceToFace) {
    return (
      <div className="meeting-facing">
        <Half reader="them" lines={lines} language={code} label="Phía khách" />
        <Half reader="me" lines={lines} language="vi" label="Phía bạn" />
      </div>
    );
  }
  return <Bilingual lines={lines} language={code} />;
}

function Bilingual({
  lines,
  language,
}: {
  readonly lines: readonly MeetingLine[];
  readonly language: string;
}) {
  const { ref } = useStickToBottom(lines, true);
  return (
    <div className="meeting-scroll" ref={ref}>
      {lines.length === 0 ? (
        <Text as="p" color="secondary">
          Mời mọi người nói. Lời và bản dịch hiện ở đây.
        </Text>
      ) : (
        <MeetingLines lines={lines} language={language} />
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
}: {
  readonly reader: MeetingSpeaker;
  readonly lines: readonly MeetingLine[];
  readonly language: string;
  readonly label: string;
}) {
  const { ref } = useStickToBottom(lines, true);
  return (
    <section
      className="meeting-half meeting-scroll"
      data-reader={reader}
      aria-label={label}
      lang={language}
      ref={ref}
    >
      {lines.map((line) => (
        <p key={line.id} data-own={line.speaker === reader}>
          {line.speaker === reader ? line.original : line.translated}
        </p>
      ))}
    </section>
  );
}
