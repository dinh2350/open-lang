import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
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
import { DoneIcon } from '@/icons';
import { Page } from '@/layout/page';
import { countLessons, countText } from './lesson-count';
import { LessonsBar } from './lessons-bar';
import { MyLessons } from './my-lessons';
import { PathQuestions } from './path-questions';
import { PracticeLeft } from './practice-left';
import { useLearningPath } from './use-learning-path';
import { type LessonHistory, useLessonHistory } from './use-lesson-history';
import { useNextLesson } from './use-next-lesson';
import './path-page.css';

/** When a lesson counts as learned, and when as mastered. */
const WHEN_REACHED =
  'Học đủ 3 phút là "Đã học". Tự nói được phần lớn câu mẫu, không phải lặp lại ngay sau gia sư, là "Thành thạo".';

/**
 * The paths to choose from, the stages of the one the Member follows, then the
 * lessons beside the paths. Any lesson can be opened; each says
 * whether the Member has learned or mastered it.
 */
export function PathPage() {
  const { path, choose, hasSaveFailed } = useLearningPath();
  // Without the history the lessons still open; none is marked.
  const { history } = useLessonHistory();
  const { next: found } = useNextLesson(path);
  const next = found === 'all-done' ? undefined : found;

  return (
    <Page
      title="Lộ trình"
      intro={`Mỗi lộ trình đi từ dễ đến khó. Bài nào cũng mở sẵn. ${WHEN_REACHED}`}
    >
      {next !== undefined && (
        <Link href={`/?lesson=${next.id}`} className="path-next">
          {`Học tiếp: ${next.title}`}
        </Link>
      )}
      <Paths
        chosen={path}
        choose={choose}
        hasSaveFailed={hasSaveFailed}
        history={history}
      />
      {path.stages.map((stage) => (
        <StageSection
          key={stage.id}
          stage={stage}
          history={history}
          nextId={next?.id}
        />
      ))}
      <MyLessons />
      <Section title="Bài khác" intro="Thêm bài theo chủ đề và IELTS.">
        <Topics topics={LESSON_TOPICS} history={history} nextId={next?.id} />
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
    <li className="tile" data-chosen={isChosen} aria-labelledby={titleId}>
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
  nextId,
}: {
  readonly stage: PathStage;
  readonly history: LessonHistory;
  readonly nextId: string | undefined;
}) {
  const lessons = lessonsOfTopics(topics);
  return (
    <Section title={`Chặng ${String(id)}: ${title}`} intro={intro}>
      <DoneCount
        title={`chặng ${String(id)}`}
        lessons={lessons}
        history={history}
      />
      <Topics topics={topics} history={history} nextId={nextId} />
    </Section>
  );
}

function Topics({
  topics,
  history,
  nextId,
}: {
  readonly topics: readonly PathTopic[];
  readonly history: LessonHistory;
  readonly nextId: string | undefined;
}) {
  const list = topics.map((topic) => (
    <Topic
      key={topic.id}
      title={topic.title}
      book={topic.book}
      lessons={lessonsOfTopics([topic])}
      topicTest={TOPIC_TESTS.find((test) => test.topic === topic.id)}
      history={history}
      nextId={nextId}
    />
  ));
  return <div className="topics">{list}</div>;
}

/** How many of the lessons are learned, as a bar and in words. */
function DoneCount({
  title,
  lessons,
  history,
}: {
  readonly title: string;
  readonly lessons: readonly Lesson[];
  readonly history: LessonHistory;
}) {
  const count = countLessons(lessons, history);
  return (
    <Stack gap={1} width="100%" maxWidth="18rem">
      <LessonsBar title={title} count={count} />
      <Text as="p" type="supporting" color="secondary">
        {countText(count)}
      </Text>
    </Stack>
  );
}

/**
 * A topic, folded to its name and how far it is. The one with the next lesson
 * is open from the start; the Member opens and folds any of them.
 */
function Topic({
  title,
  book,
  lessons,
  topicTest,
  history,
  nextId,
}: {
  readonly title: string;
  readonly book: string | undefined;
  readonly topicTest: Lesson | undefined;
  readonly lessons: readonly Lesson[];
  readonly history: LessonHistory;
  readonly nextId: string | undefined;
}) {
  const headingId = useId();
  // What the Member chose, once they did.
  const [chosen, setChosen] = useState<boolean | null>(null);
  const isOpen = chosen ?? lessons.some(({ id }) => id === nextId);
  return (
    <section aria-labelledby={headingId}>
      <details className="topic" open={isOpen}>
        <summary
          onClick={(event) => {
            // React holds the state; the browser would switch it once more.
            event.preventDefault();
            setChosen(!isOpen);
          }}
        >
          <Heading level={3} id={headingId}>
            {title}
          </Heading>
          <DoneCount title={title} lessons={lessons} history={history} />
        </summary>
        <ol className="rail">
          {lessons.map((lesson) => (
            <LessonRow
              key={lesson.id}
              lesson={lesson}
              history={history}
              isNext={lesson.id === nextId}
            />
          ))}
        </ol>
        {topicTest !== undefined && (
          <HStack gap={2} align="center" wrap="wrap" className="topic-test">
            <Link href={`/?lesson=${topicTest.id}`}>Kiểm tra chủ đề</Link>
            {history.mastered.has(topicTest.id) ? (
              <Badge variant="success" label="Đã kiểm tra" />
            ) : (
              <Text as="p" type="supporting" color="secondary">
                Biết chủ đề này rồi? Qua bài kiểm tra là được học vượt.
              </Text>
            )}
          </HStack>
        )}
        {book !== undefined && (
          <Text as="p" type="supporting" color="secondary">
            {`Học kèm sách English for Everyone ${book}, nếu bạn có sách.`}
          </Text>
        )}
      </details>
    </section>
  );
}

/** Where a lesson is on the rail. */
function placeOf(
  isPassed: boolean,
  isNext: boolean,
): 'done' | 'next' | 'later' {
  if (isPassed) return 'done';
  return isNext ? 'next' : 'later';
}

/** How far the Member is with the lesson, the furthest only. */
function StandingBadge({
  lessonId,
  history,
}: {
  readonly lessonId: string;
  readonly history: LessonHistory;
}) {
  if (history.mastered.has(lessonId)) {
    return <Badge variant="success" label="Thành thạo" />;
  }
  if (history.learned.has(lessonId)) {
    return <Badge variant="info" label="Đã học" />;
  }
  // The Member passed the test of its topic instead.
  return history.skipped.has(lessonId) ? (
    <Badge variant="info" label="Học vượt" />
  ) : null;
}

function LessonRow({
  lesson,
  history,
  isNext,
}: {
  readonly lesson: Lesson;
  readonly history: LessonHistory;
  readonly isNext: boolean;
}) {
  const titleId = useId();
  const isPassed = history.passed.has(lesson.id);
  const saidSoFar = history.saidSoFar(lesson.id);
  return (
    <li
      className="rail-lesson"
      data-place={placeOf(isPassed, isNext)}
      aria-labelledby={titleId}
    >
      <span className="rail-dot">
        {isPassed && <Icon icon={DoneIcon} size="sm" />}
      </span>
      <div className="rail-text">
        <HStack gap={2} align="center" wrap="wrap">
          <Heading level={4} id={titleId}>
            {lesson.title}
          </Heading>
          <StandingBadge lessonId={lesson.id} history={history} />
          {isNext && <Badge variant="info" label="Bài tiếp theo" />}
        </HStack>
        <Text as="p" color="secondary">
          {lesson.goal}
        </Text>
        <HStack gap={3} align="center" wrap="wrap">
          {saidSoFar !== undefined && (
            <Text as="p" type="supporting">
              {`Đã tự nói ${String(saidSoFar.said)}/${String(saidSoFar.of)} câu`}
            </Text>
          )}
          <PracticeLeft lessonId={lesson.id} left={history.leftOf(lesson.id)} />
        </HStack>
      </div>
      <Link href={`/?lesson=${lesson.id}`} className="tile-action">
        Học bài này
      </Link>
    </li>
  );
}
