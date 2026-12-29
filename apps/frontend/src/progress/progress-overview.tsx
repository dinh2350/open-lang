import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { Progress } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchProgress } from './progress-api';
import './progress-overview.css';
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
      <ul className="card-grid">{children}</ul>
    </Stack>
  );
}

/** The minutes spoken week by week, as bars from the same start. */
function Weeks({ lessons }: { readonly lessons: Progress['lessons'] }) {
  const headingId = useId();
  if (lessons.length === 0) return null;
  const weeks = weeksOf(lessons);
  const most = Math.max(...weeks.map(({ minutes }) => minutes), 1);
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3}>
      <Heading level={2} id={headingId}>
        Theo tuần
      </Heading>
      <ul className="weeks">
        {weeks.map((week) => (
          <li key={week.label}>
            <Text as="p">{`Tuần ${week.label}: ${String(week.lessons)} buổi · nói ${String(week.minutes)} phút`}</Text>
            <span
              className="week-bar"
              style={{ inlineSize: `${String((week.minutes / most) * 100)}%` }}
            />
          </li>
        ))}
      </ul>
    </Stack>
  );
}

function Missed({ missed }: { readonly missed: Progress['missed'] }) {
  if (missed.length === 0) return null;
  return (
    <Section title="Hay quên">
      {missed.map((item) => (
        <li className="tile" key={item.english}>
          <Text as="p" weight="bold">
            <span lang="en">{item.english}</span>
          </Text>
          <Text as="p" color="secondary">
            {`${item.meaning} · quên ${String(item.lapses)} lần`}
          </Text>
        </li>
      ))}
    </Section>
  );
}
