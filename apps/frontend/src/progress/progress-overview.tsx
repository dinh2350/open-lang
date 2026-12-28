import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { Progress } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchProgress } from './progress-api';
import { weeksOf } from './weeks';

/**
 * How the Member has been doing: their lessons week by week and what they
 * forget most. Left out while loading, when it fails and before any lesson.
 */
export function ProgressOverview() {
  const { user, authorizedFetch } = useAuth();
  const progress = useQuery({
    queryKey: ['progress', user?.id],
    queryFn: () => fetchProgress(authorizedFetch),
    retry: false,
  });
  if (progress.data === undefined) return null;
  return (
    <>
      <Weeks lessons={progress.data.lessons} />
      <Missed missed={progress.data.missed} />
    </>
  );
}

function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3}>
      <Heading level={2} id={headingId}>
        {title}
      </Heading>
      <Stack as="ul" gap={2}>
        {children}
      </Stack>
    </Stack>
  );
}

function Weeks({ lessons }: { readonly lessons: Progress['lessons'] }) {
  if (lessons.length === 0) return null;
  return (
    <Section title="Theo tuần">
      {weeksOf(lessons).map((week) => (
        <Stack as="li" key={week.label}>
          <Text as="p">{`Tuần ${week.label}: ${String(week.lessons)} buổi · nói ${String(week.minutes)} phút`}</Text>
        </Stack>
      ))}
    </Section>
  );
}

function Missed({ missed }: { readonly missed: Progress['missed'] }) {
  if (missed.length === 0) return null;
  return (
    <Section title="Hay quên">
      {missed.map((item) => (
        <Stack as="li" key={item.english}>
          <Text as="p">
            <span lang="en">{item.english}</span>
            {` · ${item.meaning} · quên ${String(item.lapses)} lần`}
          </Text>
        </Stack>
      ))}
    </Section>
  );
}
