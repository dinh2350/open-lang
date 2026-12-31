import { Banner } from '@astryxdesign/core/Banner';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { LearnerItemGroup, LearnerItemView } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { ProgressIcon } from '@/icons';
import { EmptyPage } from '@/layout/empty-page';
import { Page } from '@/layout/page';
import { fetchLearnerItems } from './progress-api';
import { ProgressOverview } from './progress-overview';

/** The groups of the page, in the order the User should look at them. */
const GROUPS: readonly { group: LearnerItemGroup; title: string }[] = [
  { group: 'due', title: 'Đến hạn ôn' },
  { group: 'learning', title: 'Đang học' },
  { group: 'mastered', title: 'Đã thạo' },
];

/**
 * Everything the tutor has taught the Member, across Conversations: what is
 * due for review, what is still being learned and what is mastered.
 */
export function ProgressPage() {
  const { user, authorizedFetch } = useAuth();
  const items = useQuery({
    // The key names the User, so a User who signs in on this tab never meets
    // what another User loaded here.
    queryKey: ['learner-items', user?.id],
    queryFn: () => fetchLearnerItems(authorizedFetch),
    // A refusal won't change on a retry.
    retry: false,
  });

  return (
    <Page
      title="Đã học"
      intro="Những gì gia sư đã dạy bạn, xếp theo việc cần làm trước."
    >
      {items.isPending && (
        <div role="status">
          <Text as="p" color="secondary">
            Đang tải…
          </Text>
        </div>
      )}
      {items.error !== null && (
        <Banner
          status="error"
          role="alert"
          title="Không tải được. Hãy thử lại sau."
        />
      )}
      {items.data?.length === 0 && (
        <EmptyPage
          icon={ProgressIcon}
          title="Chưa có gì để ôn."
          description="Câu và từ gia sư dạy sẽ hiện ở đây sau mỗi buổi học."
          action="Học một bài"
        />
      )}
      {(items.data?.length ?? 0) > 0 && (
        <HStack>
          <Link href="/quiz" className="tile-action">
            Làm đố
          </Link>
        </HStack>
      )}
      <ProgressOverview />
      {GROUPS.map(({ group, title }) => (
        <ItemGroup
          key={group}
          title={title}
          items={items.data?.filter((item) => item.group === group) ?? []}
        />
      ))}
    </Page>
  );
}

/** One group under its heading with how many items it has; nothing when empty. */
function ItemGroup({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly LearnerItemView[];
}) {
  const headingId = useId();
  if (items.length === 0) return null;
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3}>
      <Heading level={2} id={headingId}>
        {`${title} (${String(items.length)})`}
      </Heading>
      <ul className="card-grid">
        {items.map((item) => (
          <li className="tile" key={item.english}>
            <Text as="p" weight="bold">
              <span lang="en">{item.english}</span>
            </Text>
            <Text as="p" color="secondary">
              {item.meaning}
            </Text>
          </li>
        ))}
      </ul>
    </Stack>
  );
}
