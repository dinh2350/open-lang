import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Selector } from '@astryxdesign/core/Selector';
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
  meetingLanguageSchema,
  type MeetingSummary,
} from '@open-lang/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SyntheticEvent, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { formatDate } from '@/conversations/conversation-format';
import { Page } from '@/layout/page';
import { useMeetingsApi } from './use-meetings-api';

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
      intro="Đặt máy giữa bàn khi gặp khách nước ngoài. App dịch hai chiều ngay khi đang nói, rồi viết biên bản và việc cần làm cho bạn."
      width="narrow"
    >
      {notice !== undefined && <Banner status="warning" title={notice} />}
      {meetings.data?.interpreter !== 'off' && <NewMeeting />}
      {meetings.error !== null && (
        <Banner
          status="error"
          role="alert"
          title="Không tải được các cuộc họp. Hãy thử lại sau."
        />
      )}
      {meetings.data !== undefined && meetings.data.meetings.length > 0 && (
        <PastMeetings meetings={meetings.data.meetings} />
      )}
    </Page>
  );
}

function NewMeeting() {
  const { api, listKey } = useMeetingsApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const headingId = useId();
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<MeetingLanguage>('en');
  const [context, setContext] = useState('');
  const [terms, setTerms] = useState('');
  const create = useMutation({
    mutationFn: () =>
      api.create({
        title: title.trim(),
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
    if (title.trim() !== '') create.mutate();
  }

  return (
    <section className="panel" aria-labelledby={headingId}>
      <form onSubmit={submit}>
        <Stack gap={5}>
          <Heading level={2} id={headingId}>
            Cuộc họp mới
          </Heading>
          <TextInput
            label="Họp về việc gì?"
            placeholder="Ví dụ: Báo giá cho ABC Trading"
            width="100%"
            value={title}
            onChange={(typed) => {
              setTitle(typed.slice(0, MEETING_LIMITS.title));
            }}
          />
          <Selector
            label="Khách nói tiếng gì?"
            width="100%"
            options={MEETING_LANGUAGES.map(({ code, name }) => ({
              value: code,
              label: name,
            }))}
            value={language}
            onChange={(code) => {
              setLanguage(meetingLanguageSchema.parse(code));
            }}
          />
          <TextArea
            label="Bối cảnh (không bắt buộc)"
            description="Gặp ai, bàn gì. App dịch sát hơn khi biết trước."
            rows={2}
            width="100%"
            value={context}
            onChange={(typed) => {
              setContext(typed.slice(0, MEETING_LIMITS.context));
            }}
          />
          <TextArea
            label="Tên riêng và thuật ngữ (không bắt buộc)"
            description="Tên người, công ty, sản phẩm dễ bị nghe sai."
            placeholder="Ví dụ: Linh Nguyen, ABC Trading, thuế nhà thầu = withholding tax"
            rows={2}
            width="100%"
            value={terms}
            onChange={(typed) => {
              setTerms(typed.slice(0, MEETING_LIMITS.terms));
            }}
          />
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
            isDisabled={title.trim() === ''}
            isLoading={create.isPending}
          />
        </Stack>
      </form>
    </section>
  );
}

/** What a Meeting waits for, or nothing when all is done. */
function badgeOf({ endedAt, minutesStatus }: MeetingSummary) {
  if (endedAt === null) return <Badge variant="info" label="Đang họp" />;
  if (minutesStatus === 'generating') {
    return <Badge variant="info" label="Đang viết biên bản" />;
  }
  return minutesStatus === 'ready' ? null : (
    <Badge variant="warning" label="Chưa có biên bản" />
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
      <ul className="card-grid">
        {meetings.map((meeting) => (
          <li key={meeting.id} className="tile">
            <Link href={`/meetings/${meeting.id}`}>{meeting.title}</Link>
            <Text as="p" type="supporting" color="secondary">
              {`${formatDate(meeting.createdAt)} · ${meetingLanguage(meeting.language).name}`}
            </Text>
            {badgeOf(meeting)}
          </li>
        ))}
      </ul>
    </Stack>
  );
}
