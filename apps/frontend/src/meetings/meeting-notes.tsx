import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  LESSON_GOAL_LIMIT,
  MEETING_LIMITS,
  type MeetingDetail,
  meetingLanguage,
  type MeetingTask,
  type Minutes,
  type MinutesPoint,
} from '@open-lang/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  type SyntheticEvent,
  useContext,
  useId,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import {
  formatDate,
  formatDuration,
} from '@/conversations/conversation-format';
import { MailIcon } from '@/icons';
import { Page } from '@/layout/page';
import { writeMyLesson } from '@/lessons/my-lessons-api';
import { spokenSeconds } from './elapsed';
import { inSentence } from './in-sentence';
import { MeetingLines } from './meeting-lines';
import { minutesText } from './minutes-text';
import { useMeetingsApi } from './use-meetings-api';
import './meeting-views.css';
import './meeting-notes.css';

type View = 'minutes' | 'said';

/** The page that lists each kind of Meeting. */
const LISTS = {
  interpret: { href: '/meetings', label: 'Phiên dịch' },
  notes: { href: '/meetings/notes', label: 'Ghi chép' },
};

/** Brings what was said into view, before a link to a line of it is followed. */
const ShowSaid = createContext<() => void>(() => undefined);

/**
 * What came of a Meeting. A wide window shows the minutes beside what was
 * said; a phone shows one of them at a time.
 */
export function MeetingNotes({ meeting }: { readonly meeting: MeetingDetail }) {
  const { minutes, notes, lines, language } = meeting;
  const { code, name } = meetingLanguage(language);
  // Nobody asked for minutes of an interpreted talk yet.
  const isTalkOnly =
    meeting.kind === 'interpret' && meeting.minutesStatus === null;
  const [view, setView] = useState<View>(isTalkOnly ? 'said' : 'minutes');
  const showSaid = () => {
    // Shown before the browser follows the link, or it has nowhere to go.
    flushSync(() => {
      setView('said');
    });
  };
  return (
    <Page
      title={meeting.title}
      back={LISTS[meeting.kind]}
      intro={[
        formatDate(meeting.createdAt),
        ...(lines.length > 0 ? [formatDuration(spokenSeconds(lines))] : []),
        `Khách nói ${inSentence(name)}`,
      ].join(' · ')}
    >
      {isTalkOnly && (
        <AskForMinutes
          meetingId={meeting.id}
          onAsked={() => {
            setView('minutes');
          }}
        />
      )}
      {lines.length > 0 && (
        <div className="meeting-views" role="group" aria-label="Xem phần nào">
          <ViewButton
            label={isTalkOnly ? 'Hỏi lại' : 'Biên bản'}
            isShown={view === 'minutes'}
            onShow={() => {
              setView('minutes');
            }}
          />
          <ViewButton
            label={`Lời đã nói (${String(lines.length)})`}
            isShown={view === 'said'}
            onShow={() => {
              setView('said');
            }}
          />
        </div>
      )}
      <div className="meeting-result" data-view={view}>
        <div className="meeting-minutes">
          <ShowSaid value={showSaid}>
            {minutes !== null && (
              <MinutesParts meeting={meeting} minutes={minutes} />
            )}
            {minutes === null && !isTalkOnly && (
              <MinutesMissing meeting={meeting} />
            )}
          </ShowSaid>
          {notes.trim() !== '' && (
            <Part title="Ghi chú của bạn" isPanel>
              <p className="meeting-own-notes">{notes}</p>
            </Part>
          )}
          {lines.length > 0 && <Ask meetingId={meeting.id} />}
          <DeleteMeeting meeting={meeting} />
        </div>
        {lines.length > 0 && (
          <div className="meeting-said">
            <Part title="Toàn bộ lời đã nói">
              <MeetingLines lines={lines} language={code} />
            </Part>
          </div>
        )}
      </div>
    </Page>
  );
}

function ViewButton({
  label,
  isShown,
  onShow,
}: {
  readonly label: string;
  readonly isShown: boolean;
  readonly onShow: () => void;
}) {
  return (
    <button type="button" aria-pressed={isShown} onClick={onShow}>
      {label}
    </button>
  );
}

/** A part of the page under a heading of its own. */
function Part({
  title,
  aside,
  isPanel = false,
  children,
}: {
  readonly title: string;
  /** What stands across from the title. */
  readonly aside?: ReactNode;
  /** Whether it has a card of its own. */
  readonly isPanel?: boolean;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      className={isPanel ? 'panel' : undefined}
      aria-labelledby={headingId}
    >
      <Stack gap={3}>
        <div className="meeting-part-head">
          <Heading level={2} id={headingId}>
            {title}
          </Heading>
          {aside}
        </div>
        {children}
      </Stack>
    </section>
  );
}

/** Has the minutes of a Meeting written. */
function useWriteMinutes(id: string) {
  const { api, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.writeMinutes(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keyOf(id) }),
  });
}

/** From an interpreted talk to its minutes, for who wants them. */
function AskForMinutes({
  meetingId,
  onAsked,
}: {
  readonly meetingId: string;
  readonly onAsked: () => void;
}) {
  const write = useWriteMinutes(meetingId);
  return (
    <div className="panel meeting-ask-minutes">
      <Text as="p">
        Có điều đã hứa hay đã chốt? App viết tóm tắt, việc cần làm và email gửi
        khách từ cuộc nói chuyện này.
      </Text>
      <Button
        label="Viết biên bản"
        variant="primary"
        isLoading={write.isPending}
        onClick={() => {
          write.mutate(undefined, { onSuccess: onAsked });
        }}
      />
      {write.isError && (
        <Banner
          status="error"
          role="alert"
          title="Chưa viết được biên bản. Hãy thử lại."
        />
      )}
    </div>
  );
}

/** The minutes are on their way, or could not be written. */
function MinutesMissing({ meeting }: { readonly meeting: MeetingDetail }) {
  const again = useWriteMinutes(meeting.id);
  if (meeting.minutesStatus === 'generating') {
    return (
      <div role="status">
        <HStack gap={3} align="center">
          <Spinner size="sm" />
          <Text as="p">Đang viết biên bản, thường mất chưa đến một phút…</Text>
        </HStack>
        <div className="meeting-writing" aria-hidden>
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }
  return (
    <Stack gap={3}>
      <Banner
        status="error"
        role="alert"
        title="Chưa viết được biên bản. Lời đã nói vẫn còn đủ ở dưới."
      />
      <HStack>
        <Button
          label="Viết lại biên bản"
          variant="primary"
          isLoading={again.isPending}
          onClick={() => {
            again.mutate();
          }}
        />
      </HStack>
    </Stack>
  );
}

function MinutesParts({
  meeting,
  minutes,
}: {
  readonly meeting: MeetingDetail;
  readonly minutes: Minutes;
}) {
  const { summary, tasks, decisions, keyPoints, openQuestions, email } =
    minutes;
  if (summary === '') {
    return (
      <Banner
        status="info"
        title="Cuộc họp này chưa có lời nào nên không có biên bản."
      />
    );
  }
  return (
    <>
      <Part title="Tóm tắt">
        <p className="meeting-summary">{summary}</p>
        <HStack gap={2} wrap="wrap">
          <CopyButton label="Chép biên bản" text={minutesText(meeting)} />
          {meeting.language === 'en' && (
            <LessonFromMeeting title={meeting.title} summary={summary} />
          )}
        </HStack>
      </Part>
      <Tasks meeting={meeting} tasks={tasks} />
      <div className="panel meeting-points">
        <Points
          title="Đã quyết định"
          kind="decided"
          points={decisions}
          nothing="Chưa chốt điều gì."
        />
        <Points title="Còn bỏ ngỏ" kind="open" points={openQuestions} />
        <Points title="Ý chính" kind="point" points={keyPoints} />
      </div>
      {email !== null && (
        <Part title="Email gửi khách" isPanel>
          <div lang={meeting.language} className="meeting-email">
            <strong>{email.subject}</strong>
            <p>{email.body}</p>
          </div>
          <HStack gap={2} wrap="wrap">
            <CopyButton
              label="Chép email"
              text={`${email.subject}\n\n${email.body}`}
            />
            <a
              className="meeting-mail"
              href={`mailto:?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`}
            >
              <Icon icon={MailIcon} size="sm" />
              Mở trong app email
            </a>
          </HStack>
        </Part>
      )}
      <Text as="p" type="supporting" color="secondary">
        Biên bản do AI viết từ lời máy nghe được. Hãy đối chiếu con số, tên và
        hạn chót trước khi gửi đi.
      </Text>
    </>
  );
}

/** Where in the Meeting a point comes from. */
function Source({ point }: { readonly point: MinutesPoint }) {
  const showSaid = useContext(ShowSaid);
  if (point.lineId === null) return null;
  return (
    <a
      className="meeting-source"
      href={`#line-${point.lineId}`}
      aria-label={`Xem câu gốc của: ${point.text}`}
      onClick={showSaid}
    >
      Xem câu gốc
    </a>
  );
}

function Points({
  title,
  kind,
  points,
  nothing,
}: {
  readonly title: string;
  /** Which mark its points get. */
  readonly kind: 'decided' | 'open' | 'point';
  readonly points: readonly MinutesPoint[];
  /** What to say when there are none; without it the part is left out. */
  readonly nothing?: string;
}) {
  if (points.length === 0) {
    return nothing === undefined ? null : (
      <Part title={title}>
        <Text as="p" color="secondary">
          {nothing}
        </Text>
      </Part>
    );
  }
  return (
    <Part title={title}>
      <ul data-kind={kind}>
        {points.map((point) => (
          <li key={point.text}>
            {point.text} <Source point={point} />
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** How the minutes name the Member. */
const MEMBER = 'Bạn';

/** Who does a task and by when, in the color of their side of the table. */
function Duty({ task: { owner, due } }: { readonly task: MeetingTask }) {
  return (
    <>
      <span
        className="meeting-owner"
        data-side={owner === MEMBER ? 'me' : 'them'}
        data-nobody={owner === null}
      >
        {owner ?? 'Chưa rõ ai làm'}
      </span>
      <span className="meeting-due">
        {due === null ? 'Chưa có hạn' : `Hạn: ${due}`}
      </span>
    </>
  );
}

/** What to do now: the Member's own tasks first. */
function Tasks({
  meeting,
  tasks,
}: {
  readonly meeting: MeetingDetail;
  readonly tasks: readonly MeetingTask[];
}) {
  const { api, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  const queryKey = keyOf(meeting.id);
  /** What was ticked here, which shows at once, before the backend has it. */
  const [ticked, setTicked] = useState<Record<string, boolean | undefined>>({});
  const tick = useMutation({
    mutationFn: ({ taskId, done }: { taskId: string; done: boolean }) =>
      api.tickTask(meeting.id, taskId, done),
    onError: (_error, { taskId }) => {
      setTicked((others) => ({ ...others, [taskId]: undefined }));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const isDone = (taskId: string) =>
    ticked[taskId] ?? meeting.doneTasks.includes(taskId);

  if (tasks.length === 0) {
    return (
      <Part title="Việc cần làm" isPanel>
        <Text as="p" color="secondary">
          Không ai nhận việc gì trong cuộc họp này.
        </Text>
      </Part>
    );
  }
  const mine = tasks.filter(({ owner }) => owner === MEMBER);
  const others = tasks.filter(({ owner }) => owner !== MEMBER);
  const doneCount = tasks.filter(({ id }) => isDone(id)).length;
  return (
    <Part
      title="Việc cần làm"
      isPanel
      aside={
        <span className="meeting-progress">
          {`Xong ${String(doneCount)}/${String(tasks.length)}`}
        </span>
      }
    >
      <ul className="meeting-tasks">
        {[...mine, ...others].map((task) => (
          <li key={task.id} data-done={isDone(task.id)}>
            <CheckboxInput
              label={task.text}
              value={isDone(task.id)}
              onChange={(done) => {
                setTicked((ticks) => ({ ...ticks, [task.id]: done }));
                tick.mutate({ taskId: task.id, done });
              }}
            />
            <div className="meeting-duty">
              <Duty task={task} />
              <Source point={task} />
            </div>
          </li>
        ))}
      </ul>
      {tick.isError && (
        <Banner
          status="error"
          role="alert"
          title="Chưa lưu được. Hãy đánh dấu lại."
        />
      )}
    </Part>
  );
}

/** Copies the text, and says whether it did. */
function CopyButton({
  label,
  text,
}: {
  readonly label: string;
  readonly text: string;
}) {
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.writeText(text),
  });
  let said = label;
  if (copy.isSuccess) said = 'Đã chép';
  if (copy.isError) said = 'Không chép được';
  return (
    <Button
      label={said}
      variant="secondary"
      onClick={() => {
        copy.mutate();
      }}
    />
  );
}

/** Has an English lesson written from what the Meeting was about. */
function LessonFromMeeting({
  title,
  summary,
}: {
  readonly title: string;
  readonly summary: string;
}) {
  const { authorizedFetch } = useAuth();
  const write = useMutation({
    mutationFn: () =>
      writeMyLesson(
        authorizedFetch,
        `Họp với khách: ${title}. ${summary}`.slice(0, LESSON_GOAL_LIMIT),
      ),
  });
  if (write.isSuccess) {
    return (
      <Button
        label={`Học bài: ${write.data.title}`}
        variant="primary"
        href={`/?lesson=${write.data.id}`}
      />
    );
  }
  return (
    <>
      <Button
        label="Soạn bài tiếng Anh từ cuộc họp"
        variant="secondary"
        isLoading={write.isPending}
        onClick={() => {
          write.mutate();
        }}
      />
      {write.isError && (
        <Text as="p" role="alert">
          Chưa soạn được bài. Có thể bạn đã giữ đủ số bài trong Lộ trình.
        </Text>
      )}
    </>
  );
}

/** What one wants to know after a Meeting, a press away. */
const SUGGESTIONS = [
  'Tôi đã hứa những gì?',
  'Khách lo điều gì nhất?',
  'Lần sau cần chuẩn bị gì?',
];

function Ask({ meetingId }: { readonly meetingId: string }) {
  const { api } = useMeetingsApi();
  const [question, setQuestion] = useState('');
  const ask = useMutation({
    mutationFn: (asked: string) => api.ask(meetingId, asked),
  });
  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const asked = question.trim();
    if (asked !== '' && !ask.isPending) ask.mutate(asked);
  }
  return (
    <Part title="Hỏi về cuộc họp" isPanel>
      <div className="meeting-suggestions">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={ask.isPending}
            onClick={() => {
              ask.mutate(suggestion);
            }}
          >
            {suggestion}
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        <HStack gap={2} align="end">
          <div className="grow">
            <TextInput
              label="Câu hỏi"
              placeholder="Ví dụ: Khách muốn giao hàng khi nào?"
              width="100%"
              value={question}
              onChange={(typed) => {
                setQuestion(typed.slice(0, MEETING_LIMITS.question));
              }}
            />
          </div>
          <Button
            label="Hỏi"
            variant="primary"
            className="fit"
            type="submit"
            isLoading={ask.isPending}
          />
        </HStack>
      </form>
      <div role="status">
        {ask.data !== undefined && (
          <div className="meeting-answer">
            <strong>{ask.variables}</strong>
            <p>{ask.data}</p>
          </div>
        )}
      </div>
      {ask.isError && (
        <Banner
          status="error"
          role="alert"
          title="Chưa trả lời được. Hãy hỏi lại."
        />
      )}
    </Part>
  );
}

function DeleteMeeting({ meeting }: { readonly meeting: MeetingDetail }) {
  const { api, listKey, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isAsking, setIsAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.remove(meeting.id),
    onSuccess: async () => {
      await navigate(LISTS[meeting.kind].href);
      queryClient.removeQueries({ queryKey: keyOf(meeting.id) });
      await queryClient.invalidateQueries({ queryKey: listKey, exact: true });
    },
    onError: () => {
      setIsAsking(false);
    },
  });
  return (
    <HStack gap={4} align="center" wrap="wrap">
      <Button
        label="Xoá cuộc họp"
        variant="ghost"
        onClick={() => {
          setIsAsking(true);
        }}
      />
      {remove.isError && (
        <Text as="p" role="alert">
          Chưa xoá được. Hãy thử lại.
        </Text>
      )}
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        title="Xoá cuộc họp này?"
        description="Lời đã nói, ghi chú và biên bản sẽ mất hẳn."
        cancelLabel="Giữ lại"
        actionLabel="Xoá hẳn"
        isActionLoading={remove.isPending}
        onAction={() => {
          remove.mutate();
        }}
      />
    </HStack>
  );
}
