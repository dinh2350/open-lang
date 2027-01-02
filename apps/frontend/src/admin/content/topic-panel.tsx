import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { AdminLesson, LessonDraft } from '@open-lang/shared';
import { useId, useState } from 'react';
import { setStatus } from './content-api';
import { LessonEditor } from './lesson-editor';
import { PartMenu } from './part-menu';
import { TopicWords } from './topic-words';
import { failureText, useContentChange, useTopicContent } from './use-content';

/** The lessons of one topic, each to read, write, try and publish, and its words. */
export function TopicPanel({
  topicId,
  place,
}: {
  readonly topicId: string;
  /** The path and the stage it is in, in words. */
  readonly place: string;
}) {
  const headingId = useId();
  const topic = useTopicContent(topicId);
  const [added, setAdded] = useState<LessonDraft['kind'] | null>(null);
  const [done, setDone] = useState('');
  const lessons = topic.data?.lessons ?? [];
  return (
    <section aria-labelledby={headingId} className="topic-panel">
      <Link href="/admin/content" className="topic-back">
        ‹ Mọi lộ trình
      </Link>
      <Stack gap={1}>
        <Text as="p" type="supporting" color="secondary">
          {place}
        </Text>
        <Heading level={2} id={headingId}>
          {topic.data?.title ?? 'Chủ đề'}
        </Heading>
        {topic.data?.reference !== undefined && (
          <Text as="p" type="supporting" color="secondary">
            {`Theo ${topic.data.reference}`}
          </Text>
        )}
        <Text as="p" role="status">
          {done}
        </Text>
      </Stack>
      {topic.isPending && (
        <div role="status">
          <Text as="p" color="secondary">
            Đang tải bài học…
          </Text>
        </div>
      )}
      {topic.error !== null && (
        <Banner
          status="error"
          role="alert"
          title={failureText(topic.error, { 404: 'Không có chủ đề này.' })}
        />
      )}
      {topic.data !== undefined && (
        <>
          <ul className="lesson-cards">
            {lessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                topicId={topicId}
                lesson={lesson}
                siblings={lessons.map(({ id }) => id)}
                onDone={setDone}
              />
            ))}
          </ul>
          {added === null ? (
            <HStack gap={2} wrap="wrap">
              <Button
                label="Thêm bài học"
                onClick={() => {
                  setDone('');
                  setAdded('lesson');
                }}
              />
              <Button
                label="Thêm bài nhập vai"
                onClick={() => {
                  setDone('');
                  setAdded('role_play');
                }}
              />
            </HStack>
          ) : (
            <Stack as="section" className="tile" aria-label="Bài mới">
              <LessonEditor
                topicId={topicId}
                kind={added}
                onClose={(text = '') => {
                  setAdded(null);
                  setDone(text);
                }}
              />
            </Stack>
          )}
          <TopicWords
            key={topicId}
            topicId={topicId}
            words={topic.data.words}
          />
        </>
      )}
    </section>
  );
}

function LessonCard({
  topicId,
  lesson,
  siblings,
  onDone,
}: {
  readonly topicId: string;
  readonly lesson: AdminLesson;
  readonly siblings: readonly string[];
  readonly onDone: (text: string) => void;
}) {
  const titleId = useId();
  const [isWriting, setIsWriting] = useState(false);
  const isPublished = lesson.status === 'published';
  const publish = useContentChange((authorizedFetch) =>
    setStatus(authorizedFetch, {
      level: 'lesson',
      id: lesson.id,
      status: isPublished ? 'draft' : 'published',
    }),
  );
  return (
    <li className="tile" aria-labelledby={titleId}>
      <div className="lesson-head">
        <HStack gap={2} align="center" wrap="wrap">
          <Heading level={3} id={titleId}>
            {lesson.title}
          </Heading>
          <Badge label={lesson.kind === 'role_play' ? 'Nhập vai' : 'Bài học'} />
          <Badge
            variant={isPublished ? 'success' : 'warning'}
            label={isPublished ? 'Đã xuất bản' : 'Nháp'}
          />
          {!lesson.isReviewed && <Badge label="Chưa duyệt" />}
        </HStack>
        <PartMenu
          part={{
            level: 'lesson',
            id: lesson.id,
            title: lesson.title,
            counts: {
              lessons: 1,
              published: isPublished ? 1 : 0,
              reviewed: lesson.isReviewed ? 1 : 0,
            },
            siblings,
          }}
        />
      </div>
      {isWriting ? (
        <LessonEditor
          topicId={topicId}
          lesson={lesson}
          kind={lesson.kind}
          onClose={(text = '') => {
            setIsWriting(false);
            onDone(text);
          }}
        />
      ) : (
        <>
          <Text as="p" color="secondary">
            {lesson.goal}
          </Text>
          <ol className="lesson-sentences">
            {lesson.sentences.map(({ english, meaning }) => (
              <li key={english}>
                <span lang="en">{english}</span>
                <span className="lesson-meaning">{meaning}</span>
              </li>
            ))}
          </ol>
          {publish.error !== null && (
            <Banner
              status="error"
              role="alert"
              title={failureText(publish.error)}
            />
          )}
          <HStack gap={2} align="center" wrap="wrap">
            <Button
              label={`Sửa ${lesson.title}`}
              size="sm"
              onClick={() => {
                onDone('');
                setIsWriting(true);
              }}
            >
              Sửa
            </Button>
            <Button
              label={`Học thử ${lesson.title}`}
              size="sm"
              href={`/?lesson=${lesson.id}`}
            >
              Học thử
            </Button>
            <Button
              label={`${isPublished ? 'Ẩn' : 'Xuất bản'} ${lesson.title}`}
              size="sm"
              variant={isPublished ? 'secondary' : 'primary'}
              isLoading={publish.isPending}
              onClick={() => {
                publish.mutate(undefined);
              }}
            >
              {isPublished ? 'Ẩn' : 'Xuất bản'}
            </Button>
          </HStack>
        </>
      )}
    </li>
  );
}
