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
import { TextArea } from '@astryxdesign/core/TextArea';
import {
  LESSON_GOAL_LIMIT,
  MEETING_LIMITS,
  type MeetingDetail,
  meetingLanguage,
  type MeetingLine,
  type MeetingTask,
  type Minutes,
  type MinutesPoint,
} from '@open-lang/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import {
  formatDate,
  formatDuration,
} from '@/conversations/conversation-format';
import { MailIcon } from '@/icons';
import { Page } from '@/layout/page';
import { writeMyLesson } from '@/lessons/my-lessons-api';
import { AskAi } from './ask-ai';
import { CopyButton } from './copy-button';
import { spokenSeconds } from './elapsed';
import { inSentence } from './in-sentence';
import { MEETING_PAGES, titleOf } from './meeting-kinds';
import { MeetingLines, timeOf } from './meeting-lines';
import { MinutesEditor } from './minutes-editor';
import { minutesText } from './minutes-text';
import { START_LISTENING } from './start-listening';
import { useMeetingsApi } from './use-meetings-api';
import { useOwnNotes } from './use-own-notes';
import { Views } from './views';
import './meeting-notes.css';

type View = 'own' | 'minutes' | 'said';

/** What one wants to know after a Meeting. */
const SUGGESTIONS = [
  'Tôi cần làm gì?',
  'Viết tin nhắn tóm tắt cho sếp',
  'Lần sau cần chuẩn bị gì?',
];

/**
 * What came of a Meeting, one view at a time: what the Member wrote, the same
 * completed by the AI, and what was said.
 */
export function MeetingNotes({ meeting }: { readonly meeting: MeetingDetail }) {
  const { minutes, lines, language } = meeting;
  const isTalk = meeting.kind === 'interpret';
  // Nobody asked for minutes of an interpreted talk yet.
  const isTalkOnly = isTalk && meeting.minutesStatus === null;
  const [view, setView] = useState<View>(isTalkOnly ? 'said' : 'minutes');
  const [isEditing, setIsEditing] = useState(false);
  const own = useOwnNotes(meeting);
  const views = [
    ...(isTalk ? [] : [{ id: 'own', label: 'Của tôi' } as const]),
    ...(isTalkOnly ? [] : [{ id: 'minutes', label: 'Bản AI' } as const]),
    ...(lines.length === 0
      ? []
      : [{ id: 'said', label: 'Lời đã nói' } as const]),
  ];
  return (
    <Page
      title={titleOf(meeting)}
      back={MEETING_PAGES[meeting.kind]}
      width="narrow"
      intro={[
        formatDate(meeting.createdAt),
        ...(lines.length > 0 ? [formatDuration(spokenSeconds(lines))] : []),
        ...(language === null
          ? []
          : [`Khách nói ${inSentence(meetingLanguage(language).name)}`]),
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
      {views.length > 1 && !isEditing && (
        <Views views={views} shown={view} onShow={setView} />
      )}
      {view === 'own' && <OwnNotes own={own} />}
      {view === 'minutes' && minutes === null && (
        <MinutesMissing meeting={meeting} />
      )}
      {view === 'minutes' &&
        minutes !== null &&
        (isEditing ? (
          <MinutesEditor
            meeting={meeting}
            minutes={minutes}
            onDone={() => {
              setIsEditing(false);
            }}
          />
        ) : (
          <MinutesParts
            meeting={meeting}
            minutes={minutes}
            onEdit={() => {
              setIsEditing(true);
            }}
            onBeforeRewrite={own.save}
          />
        ))}
      {view === 'said' && <MeetingLines lines={lines} language={language} />}
      {!isEditing && (
        <>
          <MoreActions meeting={meeting} onBeforeResume={own.save} />
          {lines.length > 0 && (
            <div className="ask-dock">
              <AskAi meetingId={meeting.id} suggestions={SUGGESTIONS} />
            </div>
          )}
        </>
      )}
    </Page>
  );
}

/** What the Member wrote, which they may still add to. */
function OwnNotes({ own }: { readonly own: ReturnType<typeof useOwnNotes> }) {
  return (
    <Stack gap={2}>
      <TextArea
        label="Ghi chú của bạn"
        description="Sửa xong, bấm Viết lại ở Bản AI để AI viết theo ghi chú mới."
        width="100%"
        rows={10}
        value={own.notes}
        onChange={(typed) => {
          own.change({ notes: typed.slice(0, MEETING_LIMITS.notes) });
        }}
        onBlur={() => {
          own.saveSoon();
        }}
      />
      {own.hasSaveFailed && (
        <Banner
          status="warning"
          title="Chưa lưu được ghi chú. Sửa thêm một chữ để app thử lại."
        />
      )}
    </Stack>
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
function useWriteMinutes(id: string, onBefore?: () => Promise<void>) {
  const { api, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await onBefore?.();
      await api.writeMinutes(id);
    },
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
          <Text as="p">
            AI đang viết đầy đủ ghi chú, thường mất chưa đến một phút…
          </Text>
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
        title="AI chưa viết được. Ghi chú và lời đã nói vẫn còn đủ."
      />
      <HStack>
        <Button
          label="Cho AI viết lại"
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

/** The Member's notes as the AI completed them, to read as one document. */
function MinutesParts({
  meeting,
  minutes,
  onEdit,
  onBeforeRewrite,
}: {
  readonly meeting: MeetingDetail;
  readonly minutes: Minutes;
  readonly onEdit: () => void;
  /** Saves what the AI is to read. */
  readonly onBeforeRewrite: () => Promise<void>;
}) {
  const { summary, sections, tasks, email } = minutes;
  if (summary === '') {
    return (
      <Banner
        status="info"
        title="Cuộc họp này chưa có lời nào và chưa có ghi chú nào."
      />
    );
  }
  const hasMine = sections.some(({ points }) =>
    points.some(({ isMine }) => isMine),
  );
  return (
    <>
      <div className="minutes-tools">
        <Button label="Sửa" variant="secondary" onClick={onEdit} />
        <CopyButton label="Chép" text={minutesText(meeting)} />
        <Rewrite meeting={meeting} onBeforeRewrite={onBeforeRewrite} />
      </div>
      <article className="minutes">
        <p className="minutes-summary">{summary}</p>
        {sections.map(({ heading, points }) => (
          <Section
            key={heading}
            heading={heading}
            points={points}
            lines={meeting.lines}
          />
        ))}
        {hasMine && (
          <p className="minutes-legend">
            <strong>Chữ đậm</strong> là của bạn, chữ xám là AI thêm từ lời đã
            nói.
          </p>
        )}
      </article>
      <Tasks meeting={meeting} tasks={tasks} />
      {email !== null && (
        <Part title="Email gửi đi" isPanel>
          <div lang={meeting.language ?? undefined} className="meeting-email">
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
        AI viết từ lời máy nghe được. Hãy đối chiếu con số, tên và hạn chót
        trước khi gửi đi.
      </Text>
    </>
  );
}

function Section({
  heading,
  points,
  lines,
}: {
  readonly heading: string;
  readonly points: readonly MinutesPoint[];
  readonly lines: readonly MeetingLine[];
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      <ul>
        {points.map((point) => (
          <li key={point.text} data-mine={point.isMine}>
            <span className="minutes-point">{point.text}</span>
            <Source point={point} lines={lines} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What was said that a point comes from, a press away. */
function Source({
  point,
  lines,
}: {
  readonly point: MinutesPoint;
  readonly lines: readonly MeetingLine[];
}) {
  const [isShown, setIsShown] = useState(false);
  const sources = lines.filter(({ id }) => point.lineIds.includes(id));
  if (sources.length === 0) return null;
  return (
    <>
      <button
        type="button"
        className="source-button"
        aria-expanded={isShown}
        aria-label={`Câu gốc của: ${point.text}`}
        onClick={() => {
          setIsShown(!isShown);
        }}
      >
        Câu gốc
      </button>
      {isShown && (
        <blockquote className="source">
          {sources.map(({ id, original, startedAt }) => (
            <p key={id}>
              <time dateTime={startedAt}>{timeOf(startedAt)}</time> {original}
            </p>
          ))}
        </blockquote>
      )}
    </>
  );
}

/** Has the AI write its version anew, over the one that is there. */
function Rewrite({
  meeting,
  onBeforeRewrite,
}: {
  readonly meeting: MeetingDetail;
  readonly onBeforeRewrite: () => Promise<void>;
}) {
  const write = useWriteMinutes(meeting.id, onBeforeRewrite);
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        label="Viết lại"
        variant="secondary"
        isLoading={write.isPending}
        onClick={() => {
          setIsAsking(true);
        }}
      />
      {write.isError && (
        <Text as="p" role="alert">
          Chưa viết lại được. Hãy thử lại.
        </Text>
      )}
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        title="Viết lại Bản AI?"
        description="AI đọc lại lời đã nói và ghi chú của bạn rồi viết bản mới. Những chỗ bạn đã sửa trong Bản AI sẽ mất."
        cancelLabel="Giữ bản này"
        actionLabel="Viết lại từ đầu"
        actionVariant="primary"
        onAction={() => {
          setIsAsking(false);
          write.mutate();
        }}
      />
    </>
  );
}

/** How the minutes name the Member. */
const MEMBER = 'Bạn';

/** The side of an interpreted talk someone is on, if the minutes say. */
const sideOf = (owner: string | null) =>
  ({ [MEMBER]: 'me', Khách: 'them' })[owner ?? ''];

/** Who does a task and by when, in the color of their side of the table. */
function Duty({ task: { owner, due } }: { readonly task: MeetingTask }) {
  return (
    <>
      <span
        className="meeting-owner"
        data-side={sideOf(owner)}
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
              <Source point={task} lines={meeting.lines} />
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
        `Cuộc họp: ${title}. ${summary}`.slice(0, LESSON_GOAL_LIMIT),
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
        label="Soạn bài tiếng Anh"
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

/** What else one can do with a Meeting that ended. */
function MoreActions({
  meeting,
  onBeforeResume,
}: {
  readonly meeting: MeetingDetail;
  readonly onBeforeResume: () => Promise<void>;
}) {
  const { minutes, language } = meeting;
  return (
    <HStack gap={2} align="center" wrap="wrap">
      {meeting.kind === 'notes' && (
        <Resume meeting={meeting} onBeforeResume={onBeforeResume} />
      )}
      {(language === null || language === 'en') &&
        minutes !== null &&
        minutes.summary !== '' && (
          <LessonFromMeeting
            title={titleOf(meeting)}
            summary={minutes.summary}
          />
        )}
      <DeleteMeeting meeting={meeting} />
    </HStack>
  );
}

/** Goes back into the room, for a Meeting that was not over after all. */
function Resume({
  meeting,
  onBeforeResume,
}: {
  readonly meeting: MeetingDetail;
  readonly onBeforeResume: () => Promise<void>;
}) {
  const { api, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [isAsking, setIsAsking] = useState(false);
  const resume = useMutation({
    mutationFn: async () => {
      await onBeforeResume();
      await api.resume(meeting.id);
    },
    onSuccess: async () => {
      // Before the room shows, which then starts to listen.
      await navigate('.', { replace: true, state: START_LISTENING });
      await queryClient.invalidateQueries({ queryKey: keyOf(meeting.id) });
    },
  });
  return (
    <>
      <Button
        label="Ghi tiếp"
        variant="secondary"
        isLoading={resume.isPending}
        onClick={() => {
          if (meeting.minutes?.summary) setIsAsking(true);
          else resume.mutate();
        }}
      />
      {resume.isError && (
        <Text as="p" role="alert">
          Chưa ghi tiếp được. Hãy thử lại.
        </Text>
      )}
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        title="Ghi tiếp cuộc họp này?"
        description="Mic mở lại ngay. Khi bạn bấm Xong, AI viết lại toàn bộ, nên những chỗ bạn đã sửa trong Bản AI sẽ mất."
        cancelLabel="Thôi"
        actionLabel="Mở mic và ghi tiếp"
        actionVariant="primary"
        onAction={() => {
          setIsAsking(false);
          resume.mutate();
        }}
      />
    </>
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
      await navigate(MEETING_PAGES[meeting.kind].href);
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
        description="Lời đã nói, ghi chú và Bản AI sẽ mất hẳn."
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
