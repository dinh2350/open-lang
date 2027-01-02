import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import {
  type InterpreterKind,
  MEETING_LANGUAGES,
  MEETING_LIMITS,
  type MeetingKind,
  meetingLanguage,
  type MeetingLanguage,
  type MeetingSummary,
} from '@open-lang/shared';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  type ComponentProps,
  type SyntheticEvent,
  useId,
  useState,
} from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '@astryxdesign/core/Icon';
import {
  DoneIcon,
  MicrophoneIcon,
  NotebookIcon,
  PhoneOnTableIcon,
  VoiceIcon,
} from '@/icons';
import { MoreButton } from '@/layout/more-button';
import { Page } from '@/layout/page';
import { inSentence } from './in-sentence';
import { MEETING_PAGES, titleOf } from './meeting-kinds';
import { timeOf } from './meeting-lines';
import type { NewMeeting } from './meetings-api';
import { START_LISTENING } from './start-listening';
import { useMeetingsApi } from './use-meetings-api';
import './meetings-page.css';

/** What to know when no real interpreter is behind the page. */
const INTERPRETER_NOTICES: Record<InterpreterKind, string | undefined> = {
  off: 'Tính năng này chưa được bật trên máy chủ này.',
  fake: 'Chế độ thử: app chỉ hiện vài câu mẫu, không nghe lời bạn nói.',
  google: undefined,
};

/** What each kind of Meeting is for. */
const KINDS = {
  interpret: {
    intro:
      'Hai bên không chung tiếng? Ai nói thì bấm nút bên mình, app dịch và đọc cho bên kia nghe.',
    past: 'Các lần phiên dịch',
  },
  notes: {
    intro:
      'AI ngồi nghe cuộc họp cùng bạn và không nói gì. Bạn gạch vài chữ, hỏi nó khi cần, họp xong nó viết đầy đủ.',
    past: 'Các cuộc họp',
  },
} as const satisfies Record<MeetingKind, object>;

/** One of the two things the app does in a Meeting, and the earlier ones. */
export function MeetingsPage({ kind }: { readonly kind: MeetingKind }) {
  const { api, listKey } = useMeetingsApi();
  const meetings = useInfiniteQuery({
    queryKey: [...listKey, kind],
    queryFn: ({ pageParam }) => api.list(kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ next }) => next,
    retry: false,
  });
  const past = meetings.data?.pages.flatMap((page) => page.meetings);
  const interpreter = meetings.data?.pages[0]?.interpreter;
  /** The language of the newest talk, most likely the next one's too. */
  const lastLanguage =
    past?.find(({ language }) => language !== null)?.language ?? 'en';
  const notice = interpreter && INTERPRETER_NOTICES[interpreter];

  return (
    <Page
      title={MEETING_PAGES[kind].label}
      intro={KINDS[kind].intro}
      width="narrow"
    >
      {notice !== undefined && <Banner status="warning" title={notice} />}
      {interpreter !== 'off' && (
        <Start kind={kind} lastLanguage={lastLanguage} />
      )}
      {past === undefined && meetings.error !== null && (
        <Banner
          status="error"
          role="alert"
          title="Không tải được các cuộc họp. Hãy thử lại sau."
        />
      )}
      {past !== undefined &&
        (past.length > 0 ? (
          <PastMeetings title={KINDS[kind].past} meetings={past} />
        ) : (
          <HowItWorks kind={kind} />
        ))}
      <MoreButton list={meetings} />
    </Page>
  );
}

/** Makes a Meeting and goes to its room, handing it a state if there is one. */
function useNewMeeting(state?: object) {
  const { api, listKey } = useMeetingsApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (meeting: NewMeeting) => api.create(meeting),
    onSuccess: async (id, { kind }) => {
      void queryClient.invalidateQueries({ queryKey: listKey });
      await navigate(`${MEETING_PAGES[kind].href}/${id}`, { state });
    },
  });
}

const CREATE_FAILED = (
  <Banner status="error" role="alert" title="Chưa bắt đầu được. Hãy thử lại." />
);

function Start({
  kind,
  lastLanguage,
}: {
  readonly kind: MeetingKind;
  readonly lastLanguage: MeetingLanguage;
}) {
  return kind === 'notes' ? (
    <StartNotes />
  ) : (
    <NewTalk lastLanguage={lastLanguage} />
  );
}

/** One press and the app listens: nothing to fill in when a Meeting begins. */
function StartNotes() {
  const create = useNewMeeting(START_LISTENING);
  return (
    <div className="start-notes">
      {create.isError && CREATE_FAILED}
      <Button
        label="Bắt đầu ghi"
        variant="primary"
        size="lg"
        icon={<Icon icon={MicrophoneIcon} />}
        isLoading={create.isPending}
        onClick={() => {
          create.mutate({ kind: 'notes' });
        }}
      />
      <Text as="p" type="supporting" color="secondary">
        Nhớ báo mọi người trước khi ghi. Tiếng được gửi tới Google để viết thành
        chữ, app chỉ giữ chữ.
      </Text>
    </div>
  );
}

/** One press from here to the room: all but the language can wait. */
function NewTalk({ lastLanguage }: { readonly lastLanguage: MeetingLanguage }) {
  const headingId = useId();
  const [chosen, setChosen] = useState<MeetingLanguage>();
  const [context, setContext] = useState('');
  const [terms, setTerms] = useState('');
  const language = chosen ?? lastLanguage;
  const create = useNewMeeting();

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    if (create.isPending) return;
    create.mutate({
      kind: 'interpret',
      title: `Phiên dịch ${inSentence(meetingLanguage(language).name)}`,
      language,
      context: context.trim(),
      terms: terms.trim(),
    });
  }

  return (
    <section className="panel" aria-labelledby={headingId}>
      <form className="meeting-new" onSubmit={submit}>
        <Heading level={2} id={headingId}>
          Phiên dịch mới
        </Heading>
        <fieldset className="language-choice">
          <legend>Khách nói tiếng gì?</legend>
          {MEETING_LANGUAGES.map(({ code, name, native }) => (
            <label key={code}>
              <input
                type="radio"
                name="language"
                aria-label={name}
                checked={language === code}
                onChange={() => {
                  setChosen(code);
                }}
              />
              <strong lang={code}>{native}</strong>
              <span aria-hidden>{name.replace(/^Tiếng | \(.+\)$/g, '')}</span>
            </label>
          ))}
        </fieldset>
        <details className="meeting-more">
          <summary>Thêm bối cảnh và tên riêng để dịch sát hơn</summary>
          <Stack gap={4}>
            <TextArea
              label="Bối cảnh"
              placeholder="Ví dụ: Khách Mỹ mua nội thất, đang xin giảm giá đơn tháng 3"
              rows={2}
              width="100%"
              value={context}
              onChange={(typed) => {
                setContext(typed.slice(0, MEETING_LIMITS.context));
              }}
            />
            <TextArea
              label="Tên riêng và thuật ngữ"
              placeholder="Ví dụ: Linh Nguyen, ABC Trading, thuế nhà thầu = withholding tax"
              rows={2}
              width="100%"
              value={terms}
              onChange={(typed) => {
                setTerms(typed.slice(0, MEETING_LIMITS.terms));
              }}
            />
          </Stack>
        </details>
        {create.isError && CREATE_FAILED}
        <Button
          label="Bắt đầu phiên dịch"
          variant="primary"
          size="lg"
          type="submit"
          isLoading={create.isPending}
        />
      </form>
    </section>
  );
}

interface Step {
  readonly icon: ComponentProps<typeof Icon>['icon'];
  readonly name: string;
  readonly text: string;
}

const STEPS: Record<MeetingKind, readonly Step[]> = {
  interpret: [
    {
      icon: PhoneOnTableIcon,
      name: 'Đặt máy giữa hai người',
      text: 'Nửa màn hình của khách xoay về phía họ.',
    },
    {
      icon: MicrophoneIcon,
      name: 'Bấm, nói, bấm lại',
      text: 'Mỗi bên có một nút bằng tiếng của mình.',
    },
    {
      icon: VoiceIcon,
      name: 'Bên kia nghe và đọc',
      text: 'Bản dịch hiện ngay, rồi được đọc to khi nói xong.',
    },
  ],
  notes: [
    {
      icon: PhoneOnTableIcon,
      name: 'Đặt máy trên bàn',
      text: 'Bấm một nút là app nghe, tiếng Việt hay tiếng Anh đều được.',
    },
    {
      icon: NotebookIcon,
      name: 'Gạch vài chữ, hỏi khi cần',
      text: 'Lỡ một đoạn? Hỏi AI “Tôi vừa lỡ gì?” ngay trong cuộc họp.',
    },
    {
      icon: DoneIcon,
      name: 'Bấm Xong',
      text: 'AI viết đầy đủ quanh ghi chú của bạn, kèm việc cần làm.',
    },
  ],
};

/** What to expect, for who has not used it yet. */
function HowItWorks({ kind }: { readonly kind: MeetingKind }) {
  return (
    <ol className="meeting-steps" aria-label="Cách dùng">
      {STEPS[kind].map(({ icon, name, text }) => (
        <li key={name}>
          <span className="empty-icon">
            <Icon icon={icon} />
          </span>
          <strong>{name}</strong>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}

/** What a Meeting waits for, or nothing when all is done. */
function badgeOf({ kind, endedAt, minutesStatus, openTasks }: MeetingSummary) {
  const isTalk = kind === 'interpret';
  if (endedAt === null) {
    return (
      <Badge variant="info" label={isTalk ? 'Đang dịch' : 'Đang ghi dở'} />
    );
  }
  // Nobody asked for the minutes of this talk, so none are missing.
  if (isTalk && minutesStatus === null) return null;
  if (minutesStatus === 'generating') {
    return <Badge variant="info" label="AI đang viết" />;
  }
  if (minutesStatus !== 'ready') {
    return <Badge variant="warning" label="Chưa có Bản AI" />;
  }
  return openTasks === 0 ? null : (
    <Badge variant="warning" label={`Còn ${String(openTasks)} việc`} />
  );
}

function PastMeetings({
  title,
  meetings,
}: {
  readonly title: string;
  readonly meetings: readonly MeetingSummary[];
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={4}>
      <Heading level={2} id={headingId}>
        {title}
      </Heading>
      <ul className="meeting-list">
        {meetings.map((meeting) => (
          <li key={meeting.id}>
            <time className="meeting-date" dateTime={meeting.createdAt}>
              <strong>{new Date(meeting.createdAt).getDate()}</strong>
              {`Th ${String(new Date(meeting.createdAt).getMonth() + 1)}`}
            </time>
            <div className="grow meeting-row">
              <Link href={`${MEETING_PAGES[meeting.kind].href}/${meeting.id}`}>
                {titleOf(meeting)}
              </Link>
              <Text as="p" type="supporting" color="secondary">
                {[
                  timeOf(meeting.createdAt),
                  ...(meeting.language === null
                    ? []
                    : [meetingLanguage(meeting.language).name]),
                ].join(' · ')}
              </Text>
            </div>
            {badgeOf(meeting)}
          </li>
        ))}
      </ul>
    </Stack>
  );
}
