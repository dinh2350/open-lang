import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import {
  MEETING_LIMITS,
  type MeetingDetail,
  type MeetingLine,
} from '@open-lang/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useStickToBottom } from '@/conversation/use-stick-to-bottom';
import { useWakeLock } from '@/conversation/use-wake-lock';
import { MicrophoneIcon, PauseIcon, StarIcon } from '@/icons';
import { AskAi } from './ask-ai';
import { Elapsed, spokenSeconds } from './elapsed';
import { HeardWords } from './heard-words';
import { MEETING_PAGES } from './meeting-kinds';
import { MeetingLines, timeOf } from './meeting-lines';
import { startsListening } from './start-listening';
import type { RoomStatus } from './use-interpreter';
import { useListener } from './use-listener';
import { useMeetingsApi } from './use-meetings-api';
import { useOwnNotes } from './use-own-notes';
import { useSavedTranscript } from './use-saved-transcript';
import { Views } from './views';
import { Waveform } from './waveform';
import './notes-room.css';

const STATUS_TEXT: Record<RoomStatus, string> = {
  idle: 'Chưa nghe',
  connecting: 'Đang mở mic…',
  live: 'Đang nghe',
  reconnecting: 'Mất mạng, vẫn đang giữ lời',
  paused: 'Tạm dừng, mic đã tắt',
  'no-microphone': 'Mic chưa mở được',
  failed: 'Đã dừng nghe',
};

const PROBLEMS: Partial<Record<RoomStatus, string>> = {
  'no-microphone':
    'App không nghe được mic. Hãy cho phép mic trong trình duyệt rồi bấm Nghe tiếp.',
  failed:
    'Không nối được với máy chủ. Những gì đã ghi vẫn còn. Kiểm tra mạng rồi bấm Nghe tiếp.',
};

const isListening = (status: RoomStatus) =>
  status === 'connecting' || status === 'live' || status === 'reconnecting';

const SUGGESTIONS = ['Tôi vừa lỡ gì?', 'Đã chốt gì rồi?', 'Nên hỏi gì tiếp?'];

const VIEWS = [
  { id: 'notes', label: 'Ghi chú' },
  { id: 'said', label: 'Lời đã nói' },
] as const;

const newWords = (before: readonly MeetingLine[]) => new HeardWords(before);

/** How much of the last sentence a mark quotes. */
const QUOTE = 120;

/** A mark in the notes: when it was made, and what was being said. */
function markOf(lines: readonly MeetingLine[]): string {
  const time = `★ ${timeOf(new Date())}`;
  const sentence = lines
    .at(-1)
    ?.original.split(/(?<=[.?!…])\s+/)
    .at(-1);
  if (sentence === undefined) return time;
  const quote =
    sentence.length > QUOTE ? `${sentence.slice(0, QUOTE)}…` : sentence;
  return `${time} “${quote}”`;
}

/**
 * A Meeting that goes on: a page to write on, while the app listens without a
 * word and answers what the Member asks it in writing.
 */
export function NotesRoom({ meeting }: { readonly meeting: MeetingDetail }) {
  const { id } = meeting;
  const { api, listKey, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    transcript: words,
    lines,
    savedLines,
    hasSaveFailed,
  } = useSavedTranscript(meeting, newWords);
  const own = useOwnNotes(meeting);
  const requestAccess = useCallback(() => api.openInterpreter(id), [api, id]);
  const { status, level, start, pause, catchUp } = useListener({
    words,
    requestAccess,
  });
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('notes');
  useWakeLock();

  // The press that led here was the one to start; a reload is not.
  const shouldStart = startsListening(location.state);
  useEffect(() => {
    if (!shouldStart) return;
    start();
    void navigate('.', { replace: true, state: null });
  }, [shouldStart, start, navigate]);

  const saveAll = async () => {
    await pause();
    await savedLines.save();
    await own.save();
  };
  const end = useMutation({
    mutationFn: async () => {
      await saveAll();
      await api.end(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listKey, exact: true });
      return queryClient.invalidateQueries({ queryKey: keyOf(id) });
    },
  });
  const leave = useMutation({
    mutationFn: saveAll,
    onSuccess: async () => {
      await navigate(MEETING_PAGES.notes.href);
      queryClient.removeQueries({ queryKey: keyOf(id) });
      await queryClient.invalidateQueries({ queryKey: listKey, exact: true });
    },
  });
  const isBusy = end.isPending || leave.isPending;
  const problem = PROBLEMS[status];

  return (
    <main className="conversation-screen notes-room">
      <header className="notes-head">
        <button
          type="button"
          className="notes-back"
          aria-label="Về danh sách, dừng nghe"
          disabled={isBusy}
          onClick={() => {
            leave.mutate();
          }}
        >
          ‹
        </button>
        <h1>
          <input
            aria-label="Tên cuộc họp"
            placeholder="Cuộc họp chưa đặt tên"
            autoComplete="off"
            maxLength={MEETING_LIMITS.title}
            value={own.title}
            onChange={({ target }) => {
              own.change({ title: target.value });
            }}
          />
        </h1>
        <Views views={VIEWS} shown={view} onShow={setView} />
      </header>
      {problem !== undefined && (
        <Banner status="error" role="alert" title={problem} />
      )}
      {(end.isError || leave.isError) && (
        <Banner
          status="error"
          role="alert"
          title="Chưa lưu xong nên trang vẫn mở. Kiểm tra mạng rồi bấm lại."
        />
      )}
      {(hasSaveFailed || own.hasSaveFailed) &&
        !end.isError &&
        !leave.isError && (
          <Banner
            status="warning"
            title="Chưa lưu được phần mới nhất. App đang thử lại, đừng đóng trang."
          />
        )}
      {view === 'notes' ? (
        <textarea
          className="notes-page"
          aria-label="Ghi chú của bạn"
          placeholder="Gạch vài chữ về điều bạn thấy quan trọng. Họp xong, AI viết đầy đủ quanh ghi chú của bạn."
          maxLength={MEETING_LIMITS.notes}
          value={own.notes}
          onChange={({ target }) => {
            own.change({ notes: target.value });
          }}
          onBlur={() => {
            own.saveSoon();
          }}
        />
      ) : (
        <Said words={words} lines={lines} language={meeting.language} />
      )}
      <div className="notes-dock">
        <AskAi
          meetingId={id}
          suggestions={SUGGESTIONS}
          onBeforeAsk={async () => {
            await catchUp();
            await Promise.all([savedLines.save(), own.save()]);
          }}
        />
        <div
          className="recorder"
          role="group"
          aria-label="Điều khiển việc nghe"
          data-status={status}
        >
          {isListening(status) ? (
            <button
              type="button"
              className="recorder-main"
              aria-label="Tạm dừng"
              disabled={isBusy}
              onClick={() => void pause()}
            >
              <Icon icon={PauseIcon} />
            </button>
          ) : (
            <button
              type="button"
              className="recorder-main"
              aria-label={
                status === 'idle' && lines.length === 0
                  ? 'Bắt đầu nghe'
                  : 'Nghe tiếp'
              }
              disabled={isBusy}
              onClick={start}
            >
              <Icon icon={MicrophoneIcon} />
            </button>
          )}
          <span className="recorder-state">
            <span role="status">
              {isBusy ? 'Đang lưu những lời cuối…' : STATUS_TEXT[status]}
            </span>
            <Elapsed
              from={spokenSeconds(meeting.lines)}
              isRunning={status === 'live'}
            />
          </span>
          <Waveform level={level} />
          <button
            type="button"
            className="recorder-mark"
            onClick={() => {
              const before = own.notes === '' ? '' : `${own.notes.trimEnd()}\n`;
              own.change({
                notes: `${before}${markOf(lines)}\n`.slice(
                  0,
                  MEETING_LIMITS.notes,
                ),
              });
            }}
          >
            <Icon icon={StarIcon} size="sm" />
            Đánh dấu
          </button>
          <Button
            label="Xong"
            variant="primary"
            isLoading={end.isPending}
            isDisabled={leave.isPending}
            onClick={() => {
              end.mutate();
            }}
          />
        </div>
      </div>
    </main>
  );
}

/** What was said until now, and what is being said, which is not certain yet. */
function Said({
  words,
  lines,
  language,
}: {
  readonly words: HeardWords;
  readonly lines: readonly MeetingLine[];
  readonly language: MeetingDetail['language'];
}) {
  const draft = useSyncExternalStore(words.subscribe, words.currentDraft);
  const { ref, isAtBottom, scrollToBottom } = useStickToBottom(
    `${String(lines.length)} ${draft}`,
    true,
  );
  return (
    <div className="notes-said">
      <div className="notes-scroll" ref={ref}>
        {lines.length === 0 && draft === '' ? (
          <p className="notes-nothing">
            Lời nói sẽ hiện ở đây, tiếng Việt hay tiếng Anh đều được.
          </p>
        ) : (
          <MeetingLines lines={lines} language={language} />
        )}
        {draft !== '' && <p className="notes-draft">{draft}</p>}
      </div>
      {!isAtBottom && (
        <div className="notes-newest">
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
