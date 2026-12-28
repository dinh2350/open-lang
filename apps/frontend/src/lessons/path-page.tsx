import { Badge } from '@astryxdesign/core/Badge';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type Lesson,
  LESSON_TOPICS,
  LESSONS,
  TOPIC_TESTS,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { LESSON_SECONDS } from '@/habit/streak';
import { MyLessons } from './my-lessons';

/**
 * The path of work-English lessons, by topic. Any lesson can be opened; one
 * the Member spent at least three minutes on is marked done.
 */
export function PathPage() {
  const { user, authorizedFetch } = useAuth();
  const conversations = useQuery({
    queryKey: ['conversations', user?.id],
    queryFn: () => fetchConversations(authorizedFetch),
    retry: false,
  });
  // Without the history the lessons still open; none is marked.
  const done = new Set(
    conversations.data?.conversations
      .filter(({ durationSeconds }) => (durationSeconds ?? 0) >= LESSON_SECONDS)
      .map(({ lessonId }) => lessonId),
  );

  return (
    <Stack
      as="main"
      gap={8}
      padding={6}
      paddingBlockStart={10}
      maxWidth="56rem"
      style={{ marginInline: 'auto' }}
    >
      <Heading level={1}>Lộ trình</Heading>
      <HStack gap={4}>
        <Link href="/words">Kho từ</Link>
        <Link href="/chat">Hỏi gia sư</Link>
      </HStack>
      <MyLessons />
      {LESSON_TOPICS.map((topic) => (
        <Topic
          key={topic.id}
          title={topic.title}
          lessons={LESSONS.filter((lesson) => lesson.topic === topic.id)}
          topicTest={TOPIC_TESTS.find((test) => test.topic === topic.id)}
          done={done}
        />
      ))}
    </Stack>
  );
}

function Topic({
  title,
  lessons,
  topicTest,
  done,
}: {
  readonly title: string;
  readonly topicTest: Lesson | undefined;
  readonly lessons: readonly Lesson[];
  readonly done: ReadonlySet<string | undefined>;
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={4}>
      <Heading level={2} id={headingId}>
        {title}
      </Heading>
      <Stack as="ul" gap={5}>
        {lessons.map((lesson) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            isDone={done.has(lesson.id)}
          />
        ))}
      </Stack>
      {topicTest !== undefined && (
        <HStack gap={2} align="center">
          <Link href={`/?lesson=${topicTest.id}`}>Kiểm tra chủ đề</Link>
          {done.has(topicTest.id) && (
            <Badge variant="success" label="Đã kiểm tra" />
          )}
        </HStack>
      )}
    </Stack>
  );
}

function LessonRow({
  lesson,
  isDone,
}: {
  readonly lesson: Lesson;
  readonly isDone: boolean;
}) {
  const titleId = useId();
  return (
    <Stack as="li" aria-labelledby={titleId} gap={1}>
      <HStack gap={2} align="center">
        <Heading level={3} id={titleId}>
          {lesson.title}
        </Heading>
        {isDone && <Badge variant="success" label="Đã xong" />}
      </HStack>
      <Text as="p" color="secondary">
        {lesson.goal}
      </Text>
      <Link href={`/?lesson=${lesson.id}`}>Học bài này</Link>
    </Stack>
  );
}
