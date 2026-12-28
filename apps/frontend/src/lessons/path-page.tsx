import { Badge } from '@astryxdesign/core/Badge';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type Lesson,
  LESSON_TOPICS,
  LESSONS,
  OFFICE_CREDITS,
  OFFICE_STAGES,
  TOPIC_TESTS,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { Page } from '@/layout/page';
import { doneLessonsOf } from './done-lessons';
import { MyLessons } from './my-lessons';

/**
 * The path of office English, by stage, then the lessons beside it. Any lesson can be opened; one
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
  const done = doneLessonsOf(conversations.data?.conversations);

  return (
    <Page
      title="Lộ trình"
      intro="Bốn chặng tiếng Anh văn phòng, từ dễ đến khó. Bài nào cũng mở sẵn."
    >
      <HStack gap={3} wrap="wrap">
        <Link href="/words" className="tile-action">
          Kho từ
        </Link>
        <Link href="/chat" className="tile-action">
          Hỏi gia sư
        </Link>
      </HStack>
      <MyLessons />
      {OFFICE_STAGES.map((stage) => (
        <StageSection key={stage.id} stage={stage} done={done} />
      ))}
      <Section title="Bài khác" intro="Thêm bài theo chủ đề và IELTS.">
        <Topics topics={LESSON_TOPICS} done={done} />
      </Section>
      <Section
        title="Nguồn nội dung"
        intro="Câu mẫu trong bốn chặng lấy hoặc dựa theo các nguồn sau."
      >
        <ul>
          {OFFICE_CREDITS.map(({ name, url, note }) => (
            <li key={name}>
              <Link href={url}>{name}</Link>
              <Text as="p" type="supporting" color="secondary">
                {note}
              </Text>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}

interface TopicSummary {
  readonly id: Lesson['topic'];
  readonly title: string;
}

type DoneLessons = ReadonlySet<string | undefined>;

/** A part of the page under a heading of its own. */
function Section({
  title,
  intro,
  children,
}: {
  readonly title: string;
  readonly intro: string;
  readonly children: ReactNode;
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={5}>
      <Stack gap={1}>
        <Heading level={2} id={headingId}>
          {title}
        </Heading>
        <Text as="p" color="secondary">
          {intro}
        </Text>
      </Stack>
      {children}
    </Stack>
  );
}

/** One stage: its topics with lessons, then those still being written. */
function StageSection({
  stage: { id, title, intro, topics },
  done,
}: {
  readonly stage: (typeof OFFICE_STAGES)[number];
  readonly done: DoneLessons;
}) {
  const lessons = LESSONS.filter(({ stage }) => stage === id);
  const open = new Set(lessons.map(({ topic }) => topic));
  const drafts = topics.filter((topic) => !open.has(topic.id));
  return (
    <Section title={`Chặng ${String(id)}: ${title}`} intro={intro}>
      <DoneCount title={`chặng ${String(id)}`} lessons={lessons} done={done} />
      <Topics
        topics={topics.filter((topic) => open.has(topic.id))}
        done={done}
      />
      <Stack gap={2}>
        <Text as="p" type="supporting" color="secondary">
          Đang soạn
        </Text>
        <ul
          className="draft-topics"
          aria-label={`Đang soạn ở chặng ${String(id)}`}
        >
          {drafts.map((topic) => (
            <li key={topic.id}>{topic.title}</li>
          ))}
        </ul>
      </Stack>
    </Section>
  );
}

function Topics({
  topics,
  done,
}: {
  readonly topics: readonly TopicSummary[];
  readonly done: DoneLessons;
}) {
  return topics.map((topic) => (
    <Topic
      key={topic.id}
      title={topic.title}
      lessons={LESSONS.filter((lesson) => lesson.topic === topic.id)}
      topicTest={TOPIC_TESTS.find((test) => test.topic === topic.id)}
      done={done}
    />
  ));
}

/** How many of the lessons are done, as a bar and in words. */
function DoneCount({
  title,
  lessons,
  done,
}: {
  readonly title: string;
  readonly lessons: readonly Lesson[];
  readonly done: DoneLessons;
}) {
  const doneCount = lessons.filter((lesson) => done.has(lesson.id)).length;
  return (
    <Stack gap={1} maxWidth="18rem">
      <ProgressBar
        label={`Tiến độ ${title}`}
        isLabelHidden
        variant="success"
        value={doneCount}
        max={lessons.length}
      />
      <Text as="p" type="supporting" color="secondary">
        {`${String(doneCount)}/${String(lessons.length)} bài đã xong`}
      </Text>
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
  readonly done: DoneLessons;
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3}>
      <Heading level={3} id={headingId}>
        {title}
      </Heading>
      <DoneCount title={title} lessons={lessons} done={done} />
      <ul className="card-grid">
        {lessons.map((lesson) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            isDone={done.has(lesson.id)}
          />
        ))}
      </ul>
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
    <li className="tile" aria-labelledby={titleId}>
      <HStack gap={2} align="center">
        <Heading level={4} id={titleId}>
          {lesson.title}
        </Heading>
        {isDone && <Badge variant="success" label="Đã xong" />}
      </HStack>
      <Text as="p" color="secondary">
        {lesson.goal}
      </Text>
      <Link href={`/?lesson=${lesson.id}`} className="tile-action">
        Học bài này
      </Link>
    </li>
  );
}
