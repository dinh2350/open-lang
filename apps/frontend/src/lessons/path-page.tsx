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
import { type ReactNode, useId, useState } from 'react';
import { Page } from '@/layout/page';
import { MyLessons } from './my-lessons';
import { PathQuestions } from './path-questions';
import { useLearningPath } from './use-learning-path';
import {
  type LessonHistory,
  type SaidSoFar,
  useLessonHistory,
} from './use-lesson-history';

/**
 * The paths to choose from, the stages of the one the Member follows, then the
 * lessons beside the paths. Any lesson can be opened; one the Member said enough
 * of on their own is marked done.
 */
export function PathPage() {
  const { path, choose, hasSaveFailed } = useLearningPath();
  // Without the history the lessons still open; none is marked.
  const { history } = useLessonHistory();

  return (
    <Page
      title="Lộ trình"
      intro="Mỗi lộ trình đi từ dễ đến khó. Bài nào cũng mở sẵn. Bài xong khi bạn tự nói được phần lớn câu mẫu, không phải lặp lại ngay sau gia sư. Bài nhập vai xong sau 3 phút nói."
    >
      <HStack gap={3} wrap="wrap">
        <Link href="/words" className="tile-action">
          Kho từ
        </Link>
        <Link href="/chat" className="tile-action">
          Hỏi gia sư
        </Link>
        <Link href="/listening" className="tile-action">
          Nghe và chép
        </Link>
      </HStack>
      <Paths
        chosen={path}
        choose={choose}
        hasSaveFailed={hasSaveFailed}
        history={history}
      />
      <MyLessons />
      {path.stages.map((stage) => (
        <StageSection key={stage.id} stage={stage} history={history} />
      ))}
      <Section title="Bài khác" intro="Thêm bài theo chủ đề và IELTS.">
        <Topics topics={LESSON_TOPICS} history={history} />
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
  history,
}: {
  readonly chosen: LearningPath;
  readonly choose: ReturnType<typeof useLearningPath>['choose'];
  readonly hasSaveFailed: boolean;
  readonly history: LessonHistory;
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
            history={history}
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
  history,
}: {
  readonly path: LearningPath;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
  readonly history: LessonHistory;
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
        history={history}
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
  history,
}: {
  readonly stage: PathStage;
  readonly history: LessonHistory;
}) {
  const lessons = lessonsOfTopics(topics);
  return (
    <Section title={`Chặng ${String(id)}: ${title}`} intro={intro}>
      <DoneCount
        title={`chặng ${String(id)}`}
        lessons={lessons}
        history={history}
      />
      <Topics topics={topics} history={history} />
    </Section>
  );
}

function Topics({
  topics,
  history,
}: {
  readonly topics: readonly PathTopic[];
  readonly history: LessonHistory;
}) {
  return topics.map((topic) => (
    <Topic
      key={topic.id}
      title={topic.title}
      book={topic.book}
      lessons={lessonsOfTopics([topic])}
      topicTest={TOPIC_TESTS.find((test) => test.topic === topic.id)}
      history={history}
    />
  ));
}

/** How many of the lessons are done, as a bar and in words. */
function DoneCount({
  title,
  lessons,
  history,
}: {
  readonly title: string;
  readonly lessons: readonly Lesson[];
  readonly history: LessonHistory;
}) {
  const doneCount = lessons.filter(({ id }) => history.done.has(id)).length;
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
  history,
}: {
  readonly title: string;
  readonly book: string | undefined;
  readonly topicTest: Lesson | undefined;
  readonly lessons: readonly Lesson[];
  readonly history: LessonHistory;
}) {
  const headingId = useId();
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3}>
      <Heading level={3} id={headingId}>
        {title}
      </Heading>
      <DoneCount title={title} lessons={lessons} history={history} />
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
            isDone={history.done.has(lesson.id)}
            saidSoFar={history.saidSoFar(lesson.id)}
          />
        ))}
      </ul>
      {topicTest !== undefined && (
        <HStack gap={2} align="center">
          <Link href={`/?lesson=${topicTest.id}`}>Kiểm tra chủ đề</Link>
          {history.done.has(topicTest.id) && (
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
  saidSoFar,
}: {
  readonly lesson: Lesson;
  readonly isDone: boolean;
  readonly saidSoFar: SaidSoFar | undefined;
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
      {saidSoFar !== undefined && (
        <Text as="p" type="supporting">
          {`Đã tự nói ${String(saidSoFar.said)}/${String(saidSoFar.of)} câu`}
        </Text>
      )}
      <Link href={`/?lesson=${lesson.id}`} className="tile-action">
        Học bài này
      </Link>
    </li>
  );
}
