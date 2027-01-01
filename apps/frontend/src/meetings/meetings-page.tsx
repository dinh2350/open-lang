import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  type InterpreterKind,
  MEETING_LANGUAGES,
  MEETING_LIMITS,
  meetingLanguage,
  type MeetingLanguage,
  type MeetingSummary,
} from '@open-lang/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ComponentProps,
  type SyntheticEvent,
  useId,
  useState,
} from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '@astryxdesign/core/Icon';
import { InterpretIcon, NotebookIcon, PhoneOnTableIcon } from '@/icons';
import { Page } from '@/layout/page';
import { inSentence } from './in-sentence';
import { useMeetingsApi } from './use-meetings-api';
import './meetings-page.css';

const timeFormat = new Intl.DateTimeFormat('vi', {
  hour: '2-digit',
  minute: '2-digit',
});

/** What to know when no real interpreter is behind the page. */
const INTERPRETER_NOTICES: Record<InterpreterKind, string | undefined> = {
  off: 'Phiên dịch chưa được bật trên máy chủ này.',
  fake: 'Chế độ thử: app chỉ hiện vài câu mẫu, không dịch lời bạn nói.',
  google: undefined,
};

/** Phiên dịch: prepare a Meeting with a customer, or open an earlier one. */
export function MeetingsPage() {
  const { api, listKey } = useMeetingsApi();
  const meetings = useQuery({
    queryKey: listKey,
    queryFn: () => api.list(),
    retry: false,
  });
  const notice =
    meetings.data && INTERPRETER_NOTICES[meetings.data.interpreter];

  return (
    <Page
      title="Phiên dịch cuộc họp"
      intro="Gặp khách nước ngoài, cứ nói tiếng Việt. App dịch hai chiều rồi viết biên bản cho bạn."
      width="narrow"
    >
      {notice !== undefined && <Banner status="warning" title={notice} />}
      {meetings.data?.interpreter !== 'off' && (
        <NewMeeting
          lastLanguage={meetings.data?.meetings[0]?.language ?? 'en'}
        />
      )}
      {meetings.error !== null && (
        <Banner
          status="error"
          role="alert"
          title="Không tải được các cuộc họp. Hãy thử lại sau."
        />
      )}
      {meetings.data !== undefined &&
        (meetings.data.meetings.length > 0 ? (
          <PastMeetings meetings={meetings.data.meetings} />
        ) : (
          <HowItWorks />
        ))}
    </Page>
  );
}

/** One press from here to the room: all but the language can wait. */
function NewMeeting({
  lastLanguage,
}: {
  /** The language of the newest Meeting, most likely the next one's too. */
  readonly lastLanguage: MeetingLanguage;
}) {
  const { api, listKey } = useMeetingsApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const headingId = useId();
  const [chosen, setChosen] = useState<MeetingLanguage>();
  const [title, setTitle] = useState('');
  const [context, setContext] = useState('');
  const [terms, setTerms] = useState('');
  const language = chosen ?? lastLanguage;
  const create = useMutation({
    mutationFn: () =>
      api.create({
        title:
          title.trim() ||
          `Họp với khách nói ${inSentence(meetingLanguage(language).name)}`,
        language,
        context: context.trim(),
        terms: terms.trim(),
      }),
    onSuccess: async (id) => {
      void queryClient.invalidateQueries({ queryKey: listKey, exact: true });
      await navigate(`/meetings/${id}`);
    },
  });

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    if (!create.isPending) create.mutate();
  }

  return (
    <section className="panel" aria-labelledby={headingId}>
      <form className="meeting-new" onSubmit={submit}>
        <Heading level={2} id={headingId}>
          Cuộc họp mới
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
        <TextInput
          label="Họp về việc gì? (không bắt buộc)"
          placeholder="Ví dụ: Báo giá cho ABC Trading"
          width="100%"
          value={title}
          onChange={(typed) => {
            setTitle(typed.slice(0, MEETING_LIMITS.title));
          }}
        />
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
        {create.isError && (
          <Banner
            status="error"
            role="alert"
            title="Chưa tạo được cuộc họp. Hãy thử lại."
          />
        )}
        <Button
          label="Vào phòng họp"
          variant="primary"
          size="lg"
          type="submit"
          isLoading={create.isPending}
        />
      </form>
    </section>
  );
}

const STEPS: readonly {
  readonly icon: ComponentProps<typeof Icon>['icon'];
  readonly name: string;
  readonly text: string;
}[] = [
  {
    icon: PhoneOnTableIcon,
    name: 'Đặt máy giữa bàn',
    text: 'Xin phép khách bằng câu app viết sẵn.',
  },
  {
    icon: InterpretIcon,
    name: 'Nói như bình thường',
    text: 'App tự nhận ai nói tiếng gì, hiện và đọc bản dịch.',
  },
  {
    icon: NotebookIcon,
    name: 'Nhận biên bản',
    text: 'Việc cần làm, điều đã chốt và email gửi khách.',
  },
];

/** What to expect, for who has held no Meeting yet. */
function HowItWorks() {
  return (
    <ol className="meeting-steps" aria-label="Cách dùng">
      {STEPS.map(({ icon, name, text }) => (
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
function badgeOf({ endedAt, minutesStatus, openTasks }: MeetingSummary) {
  if (endedAt === null) return <Badge variant="info" label="Đang họp" />;
  if (minutesStatus === 'generating') {
    return <Badge variant="info" label="Đang viết biên bản" />;
  }
  if (minutesStatus !== 'ready') {
    return <Badge variant="warning" label="Chưa có biên bản" />;
  }
  return openTasks === 0 ? null : (
    <Badge variant="warning" label={`Còn ${String(openTasks)} việc`} />
  );
}

function PastMeetings({
  meetings,
}: {
  readonly meetings: readonly MeetingSummary[];
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={4}>
      <Heading level={2} id={headingId}>
        Các cuộc họp
      </Heading>
      <ul className="meeting-list">
        {meetings.map((meeting) => (
          <li key={meeting.id}>
            <time className="meeting-date" dateTime={meeting.createdAt}>
              <strong>{new Date(meeting.createdAt).getDate()}</strong>
              {`Th ${String(new Date(meeting.createdAt).getMonth() + 1)}`}
            </time>
            <div className="grow meeting-row">
              <Link href={`/meetings/${meeting.id}`}>{meeting.title}</Link>
              <Text as="p" type="supporting" color="secondary">
                {`${timeFormat.format(new Date(meeting.createdAt))} · ${meetingLanguage(meeting.language).name}`}
              </Text>
            </div>
            {badgeOf(meeting)}
          </li>
        ))}
      </ul>
    </Stack>
  );
}
