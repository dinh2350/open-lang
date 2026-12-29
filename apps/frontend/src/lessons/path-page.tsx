import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  CREDITS,
  LEARNING_PATHS,
  type LearningPath,
  type Lesson,
  LESSON_TOPICS,
  lessonsOfPath,
  lessonsOfTopics,
  type PathStage,
  type PathTopic,
  TOPIC_TESTS,
} from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchConversations } from '@/conversations/conversations-api';
import { Page } from '@/layout/page';
import { doneLessonsOf } from './done-lessons';
import { MyLessons } from './my-lessons';
import { PathQuestions } from './path-questions';
import { useLearningPath } from './use-learning-path';

/**
 * The paths to choose from, the stages of the one the Member follows, then the
 * lessons beside the paths. Any lesson can be opened; one the Member spent at
 * least three minutes on is marked done.
 */
export function PathPage() {
  const { user, authorizedFetch } = useAuth();
  const { path, choose, hasSaveFailed } = useLearningPath();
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
      intro="Mỗi lộ trình đi từ dễ đến khó. Bài nào cũng mở sẵn."
    >
      <HStack gap={3} wrap="wrap">
        <Link href="/words" className="tile-action">
          Kho từ
        </Link>
        <Link href="/chat" className="tile-action">
          Hỏi gia sư
        </Link>
      </HStack>
      <Paths
        chosen={path}
        choose={choose}
        hasSaveFailed={hasSaveFailed}
        done={done}
      />
      <MyLessons />
      {path.stages.map((stage) => (
        <StageSection key={stage.id} stage={stage} done={done} />
      ))}
      <Section title="Bài khác" intro="Thêm bài theo chủ đề và IELTS.">
        <Topics topics={LESSON_TOPICS} done={done} />
      </Section>
      <Section
        title="Nguồn nội dung"
        intro="Câu mẫu trong các lộ trình lấy hoặc dựa theo các nguồn sau."
      >
        <ul>
          {CREDITS.map(({ name, url, note }) => (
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

/** Every path, with the one the Member follows marked, and how to change. */
function Paths({
  chosen,
  choose,
  hasSaveFailed,
  done,
}: {
  readonly chosen: LearningPath;
  readonly choose: ReturnType<typeof useLearningPath>['choose'];
  readonly hasSaveFailed: boolean;
  readonly done: DoneLessons;
}) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <Section
      title="Chọn lộ trình"
      intro="Đổi lúc nào cũng được. Bài đã học vẫn được tính."
    >
      <ul className="card-grid path-grid">
        {LEARNING_PATHS.map((path) => (
          <PathCard
            key={path.id}
            path={path}
            isChosen={path.id === chosen.id}
            onChoose={() => {
              choose(path.id);
            }}
            done={done}
          />
        ))}
      </ul>
      {hasSaveFailed && (
        <Text as="p" role="alert">
          Chưa lưu được lộ trình này. Lần sau có thể bạn phải chọn lại.
        </Text>
      )}
      {isAsking ? (
        <Stack maxWidth="24rem">
          <PathQuestions
            onChoose={(id, selfLevel) => {
              choose(id, selfLevel);
              setIsAsking(false);
            }}
            onSkip={() => {
              setIsAsking(false);
            }}
          />
        </Stack>
      ) : (
        <HStack>
          <Button
            label="Trả lời lại hai câu hỏi"
            variant="secondary"
            onClick={() => {
              setIsAsking(true);
            }}
          />
        </HStack>
      )}
    </Section>
  );
}

function PathCard({
  path,
  isChosen,
  onChoose,
  done,
}: {
  readonly path: LearningPath;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
  readonly done: DoneLessons;
}) {
  const titleId = useId();
  return (
    <li className="tile" aria-labelledby={titleId}>
      <HStack gap={2} align="center" wrap="wrap">
        <Heading level={3} id={titleId}>
          {path.title}
        </Heading>
        {isChosen && <Badge variant="info" label="Đang học" />}
      </HStack>
      <Text as="p" color="secondary">
        {path.audience}
      </Text>
      <DoneCount
        title={`lộ trình ${path.title}`}
        lessons={lessonsOfPath(path)}
        done={done}
      />
      {!isChosen && (
        <Button
          label="Chuyển sang lộ trình này"
          variant="secondary"
          onClick={onChoose}
        />
      )}
    </li>
  );
}

/** One stage: how much of it is done, then its topics. */
function StageSection({
  stage: { id, title, intro, topics },
  done,
}: {
  readonly stage: PathStage;
  readonly done: DoneLessons;
}) {
  const lessons = lessonsOfTopics(topics);
  return (
    <Section title={`Chặng ${String(id)}: ${title}`} intro={intro}>
      <DoneCount title={`chặng ${String(id)}`} lessons={lessons} done={done} />
      <Topics topics={topics} done={done} />
    </Section>
  );
}

function Topics({
  topics,
  done,
}: {
  readonly topics: readonly PathTopic[];
  readonly done: DoneLessons;
}) {
  return topics.map((topic) => (
    <Topic
      key={topic.id}
      title={topic.title}
      book={topic.book}
      lessons={lessonsOfTopics([topic])}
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
    <Stack gap={1} width="100%" maxWidth="18rem">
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
  book,
  lessons,
  topicTest,
  done,
}: {
  readonly title: string;
  readonly book: string | undefined;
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
      {book !== undefined && (
        <Text as="p" type="supporting" color="secondary">
          {`Học kèm sách English for Everyone ${book}, nếu bạn có sách.`}
        </Text>
      )}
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
