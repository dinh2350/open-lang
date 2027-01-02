import { Banner } from '@astryxdesign/core/Banner';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import {
  type ConversationSummary,
  type ReportStatus,
  USER_LESSON_ID,
} from '@open-lang/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { MoreButton } from '@/layout/more-button';
import { Page } from '@/layout/page';
import { EmptyPage } from '@/layout/empty-page';
import { HistoryIcon, NotebookIcon } from '@/icons';
import './history-page.css';
import { formatDate, formatDuration } from './conversation-format';
import { fetchConversations } from './conversations-api';

const reportLabels: Record<ReportStatus | 'none', string> = {
  none: 'Chưa có',
  generating: 'Đang tạo',
  ready: 'Sẵn sàng',
  failed: 'Không tạo được',
};

/**
 * The Member's past Conversations, newest first, each linking to its Report.
 * The older ones come when the Member asks for more.
 */
export function HistoryPage() {
  const { user, authorizedFetch } = useAuth();
  const conversations = useInfiniteQuery({
    // The key names the User, so a User who signs in on this tab never meets
    // what another User loaded here.
    queryKey: ['conversations', user?.id],
    queryFn: ({ pageParam }) => fetchConversations(authorizedFetch, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ next }) => next,
    // A refusal won't change on a retry.
    retry: false,
  });
  const captionId = useId();
  const shown = conversations.data?.pages.flatMap((page) => page.conversations);

  return (
    <Page
      title="Lịch sử học"
      intro="Mở một buổi để xem lại ghi chú và đánh giá."
      width="wide"
    >
      {conversations.isPending && (
        <div role="status">
          <Text as="p" color="secondary">
            Đang tải lịch sử…
          </Text>
        </div>
      )}
      {shown === undefined && conversations.error !== null && (
        <Banner
          status="error"
          role="alert"
          title="Không tải được lịch sử. Hãy thử lại sau."
        />
      )}
      {shown?.length === 0 && (
        <EmptyPage
          icon={HistoryIcon}
          title="Bạn chưa có buổi học nào."
          description="Học xong một bài, bạn xem lại ghi chú và đánh giá ở đây."
          action="Học bài đầu tiên"
        />
      )}
      {shown !== undefined && shown.length > 0 && (
        // Table wraps the <table> in a scroll region (role="group") that
        // takes its name from aria-labelledby, not from the caption.
        <div className="tile history-card">
          <Table verticalAlign="top" aria-labelledby={captionId}>
            {/* Astryx has no caption component; children mode puts this
                native caption straight into the <table>. */}
            <caption
              id={captionId}
              style={{
                captionSide: 'bottom',
                paddingBlockStart: 'var(--spacing-4)',
              }}
            >
              <Text type="supporting" color="secondary">
                Các buổi học của bạn, mới nhất trước.
              </Text>
            </caption>
            <TableHeader>
              <TableRow>
                <TableHeaderCell scope="col">Buổi học</TableHeaderCell>
                <TableHeaderCell scope="col">
                  <HStack as="span" gap={2} align="center">
                    <Icon icon={NotebookIcon} color="secondary" />
                    <span>Ghi chú</span>
                  </HStack>
                </TableHeaderCell>
                <TableHeaderCell scope="col">Thời lượng</TableHeaderCell>
                <TableHeaderCell scope="col">Báo cáo</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((conversation) => (
                <ConversationRow
                  key={conversation.roomName}
                  conversation={conversation}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <MoreButton list={conversations} />
    </Page>
  );
}

/** What the Conversation was about, as far as it is known. */
function titleOf({ lessonId, lessonTitle }: ConversationSummary): string {
  if (lessonTitle !== undefined) return lessonTitle;
  return lessonId !== undefined && USER_LESSON_ID.test(lessonId)
    ? 'Bài của tôi'
    : 'Buổi nói';
}

function ConversationRow({
  conversation,
}: {
  readonly conversation: ConversationSummary;
}) {
  return (
    <TableRow>
      <TableHeaderCell scope="row">
        <Link
          href={`/conversations/${encodeURIComponent(conversation.roomName)}`}
        >
          <span className="history-link">
            <span className="history-title">{titleOf(conversation)}</span>
            <time dateTime={conversation.createdAt}>
              {formatDate(conversation.createdAt)}
            </time>
          </span>
        </Link>
      </TableHeaderCell>
      <TableCell>{conversation.noteCount}</TableCell>
      <TableCell>{formatDuration(conversation.durationSeconds)}</TableCell>
      <TableCell>{reportLabels[conversation.reportStatus ?? 'none']}</TableCell>
    </TableRow>
  );
}
