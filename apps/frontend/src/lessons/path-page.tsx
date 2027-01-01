import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type OutlineLesson,
  type OutlineStage,
  type OutlineTopic,
  type PathSummary,
} from '@open-lang/shared';
import { type ReactNode, type SyntheticEvent, useId, useState } from 'react';
import { useParams } from 'react-router';
import { DoneIcon } from '@/icons';
import { NotFoundPage } from '@/layout/not-found-page';
import { Page } from '@/layout/page';
import { countLessons, countText, type LessonCount } from './lesson-count';
import { LessonsBar } from './lessons-bar';
import { IN_PREPARATION, LoadingState } from './loading-state';
import { MyLessons } from './my-lessons';
import { PathQuestions } from './path-questions';
import { PracticeLeft } from './practice-left';
import { useOutline } from './use-catalog';
import { type ChosenPath, useLearningPath } from './use-learning-path';
import { type LessonHistory, useLessonHistory } from './use-lesson-history';
import { useNextLesson } from './use-next-lesson';
import './path-page.css';

/** When a lesson counts as learned, and when as mastered. */
const WHEN_REACHED =
  'Học đủ 3 phút là "Đã học". Tự nói được phần lớn câu mẫu, không phải lặp lại ngay sau gia sư, là "Thành thạo".';

/**
 * The paths to choose from, the stages of the one the Member follows, then the
 * lessons written for them and the paths to dip into. Any lesson can be
 * opened; each says whether the Member has learned or mastered it.
 */
export function PathPage() {
  const chosen = useLearningPath();
  const { path, extraPaths } = chosen;
  // Without the history the lessons still open; none is marked.
  const { history } = useLessonHistory(path);
  const { next: found } = useNextLesson(chosen);
  const next = found === 'all-done' ? undefined : found;
  const isEmpty = !chosen.isLoading && !chosen.hasFailed && path === undefined;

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
      <LoadingState {...chosen} />
      {isEmpty && <Text as="p">{IN_PREPARATION}</Text>}
      {path !== undefined && (
        <>
          <Paths chosen={chosen} shownSlug={path.slug} history={history} />
          <Stages stages={path.stages} history={history} nextId={next?.id} />
        </>
      )}
      <MyLessons />
      {extraPaths.length > 0 && (
        <Section
          title="Học thêm"
          intro="Mở chủ đề bạn cần, lúc nào cũng được. Không cần học theo thứ tự."
        >
          <ul className="card-grid path-grid">
            {extraPaths.map((extra) => (
              <PathCard key={extra.slug} path={extra} history={history}>
                <Link href={`/lessons/${extra.slug}`}>Xem bài</Link>
              </PathCard>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}

/** The lessons of one path to dip into, whichever the Member follows. */
export function ExtraPathPage() {
  const { slug } = useParams();
  const { data: path, isLoading, isError, refetch } = useOutline(slug);
  const { history } = useLessonHistory(path ?? undefined);
  if (!isLoading && !isError && !path) return <NotFoundPage />;
  return (
    <Page
      title={path?.title ?? 'Lộ trình'}
      intro={path?.audience}
      back={{ href: '/lessons', label: 'Lộ trình' }}
    >
      <LoadingState
        isLoading={isLoading}
        hasFailed={isError}
        retry={() => void refetch()}
      />
      {path && (
        <Stages stages={path.stages} history={history} nextId={undefined} />
      )}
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
  chosen: { mainPaths, choose, hasSaveFailed },
  shownSlug,
  history,
}: {
  readonly chosen: ChosenPath;
  readonly shownSlug: string;
  readonly history: LessonHistory;
}) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <Section
      title="Chọn lộ trình"
      intro="Đổi lúc nào cũng được. Bài đã học vẫn được tính."
    >
      <ul className="card-grid path-grid">
        {mainPaths.map((path) => (
          <PathCard
            key={path.slug}
            path={path}
            isChosen={path.slug === shownSlug}
            history={history}
          >
            {path.slug !== shownSlug && (
              <Button
                label="Chuyển sang lộ trình này"
                variant="secondary"
                onClick={() => {
                  choose(path.slug);
                }}
              />
            )}
          </PathCard>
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
            paths={mainPaths}
            onChoose={(slug, selfLevel) => {
              choose(slug, selfLevel);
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
  isChosen = false,
  history,
  children,
}: {
  readonly path: PathSummary;
  readonly isChosen?: boolean;
  readonly history: LessonHistory;
  /** What can be done with the path. */
  readonly children: ReactNode;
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
        count={{
          ...history.inPath(path.slug),
          skipped: 0,
          of: path.lessonCount,
        }}
      />
      {children}
    </li>
  );
}

/**
 * The stages of a path. The one with the next lesson is open from the start,
 * or the first; the others hold too many lessons to show at once.
 */
function Stages({
  stages,
  history,
  nextId,
}: {
  readonly stages: readonly OutlineStage[];
  readonly history: LessonHistory;
  readonly nextId: string | undefined;
}) {
  const withNext = stages.findIndex(({ topics }) =>
    topics.some(({ lessons }) => lessons.some(({ id }) => id === nextId)),
  );
  return (
    <div className="stages">
      {stages.map((stage, index) => (
        <Stage
          key={stage.id}
          stage={stage}
          number={index + 1}
          isOpenAtFirst={index === Math.max(0, withNext)}
          history={history}
          nextId={nextId}
        />
      ))}
    </div>
  );
}

/** Whether a part is unfolded: as it is at first, until the Member says. */
function useFold(isOpenAtFirst: boolean) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const isOpen = chosen ?? isOpenAtFirst;
  return {
    isOpen,
    onSummaryClick: (event: SyntheticEvent) => {
      // React holds the state; the browser would switch it once more.
      event.preventDefault();
      setChosen(!isOpen);
    },
  };
}

/** One stage, folded to its name and how far it is. */
function Stage({
  stage: { title, intro, topics },
  number,
  isOpenAtFirst,
  history,
  nextId,
}: {
  readonly stage: OutlineStage;
  readonly number: number;
  readonly isOpenAtFirst: boolean;
  readonly history: LessonHistory;
  readonly nextId: string | undefined;
}) {
  const headingId = useId();
  const { isOpen, onSummaryClick } = useFold(isOpenAtFirst);
  const lessons = topics.flatMap((topic) => topic.lessons);
  return (
    <section aria-labelledby={headingId}>
      <details className="topic stage" open={isOpen}>
        <summary onClick={onSummaryClick}>
          <Heading level={2} id={headingId}>
            {`Chặng ${String(number)}: ${title}`}
          </Heading>
          <DoneCount
            title={`chặng ${String(number)}`}
            count={countLessons(lessons, history)}
          />
        </summary>
        {isOpen && (
          <div className="topics">
            <Text as="p" color="secondary">
              {intro}
            </Text>
            {topics.map((topic) => (
              <Topic
                key={topic.id}
                topic={topic}
                history={history}
                nextId={nextId}
              />
            ))}
          </div>
        )}
      </details>
    </section>
  );
}

/** How many of the lessons are learned, as a bar and in words. */
function DoneCount({
  title,
  count,
}: {
  readonly title: string;
  readonly count: LessonCount;
}) {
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
  topic: { title, lessons, test },
  history,
  nextId,
}: {
  readonly topic: OutlineTopic;
  readonly history: LessonHistory;
  readonly nextId: string | undefined;
}) {
  const headingId = useId();
  const { isOpen, onSummaryClick } = useFold(
    lessons.some(({ id }) => id === nextId),
  );
  return (
    <section aria-labelledby={headingId}>
      <details className="topic" open={isOpen}>
        <summary onClick={onSummaryClick}>
          <Heading level={3} id={headingId}>
            {title}
          </Heading>
          <DoneCount title={title} count={countLessons(lessons, history)} />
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
        {test !== undefined && (
          <HStack gap={2} align="center" wrap="wrap" className="topic-test">
            <Link href={`/?lesson=${test.id}`}>Kiểm tra chủ đề</Link>
            {history.mastered.has(test.id) ? (
              <Badge variant="success" label="Đã kiểm tra" />
            ) : (
              <Text as="p" type="supporting" color="secondary">
                Biết chủ đề này rồi? Qua bài kiểm tra là được học vượt.
              </Text>
            )}
          </HStack>
        )}
        {lessons.some(({ isReviewed }) => !isReviewed) && (
          <Text as="p" type="supporting" color="secondary">
            Có bài mới viết, chưa có giáo viên duyệt.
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
  readonly lesson: OutlineLesson;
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
