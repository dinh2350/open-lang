import { Badge } from '@astryxdesign/core/Badge';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type Lesson,
  lessonById,
  type LessonProgress,
  sentencesToSay,
} from '@open-lang/shared';
import { useId } from 'react';
import '@/layout/page.css';
import { PracticeLeft } from './practice-left';
import { sentencesLeftOf, useLessonProgress } from './use-lesson-history';

/** How far the Member is with the lesson, in words. */
function standing(
  lesson: Lesson,
  { said, masteredAt }: LessonProgress,
): string {
  const count = `Bạn đã tự nói được ${String(said.length)}/${String(lesson.sentences.length)} câu.`;
  return masteredAt !== undefined
    ? `${count} Bạn đã thành thạo bài này.`
    : `${count} Tự nói được ${String(sentencesToSay(lesson))} câu là thành thạo.`;
}

/**
 * The sentences of a lesson, with the ones the Member has said on their own,
 * in any sitting of it. Nothing for a role play, or while it is not known.
 */
export function LessonSentences({
  lessonId,
  refetchInterval,
}: {
  readonly lessonId: string | undefined;
  /** How often to look again while the last turns may still come in. */
  readonly refetchInterval: number | false;
}) {
  const headingId = useId();
  const progress = useLessonProgress(refetchInterval);
  const lesson = lessonById(lessonId);
  if (
    lesson === undefined ||
    sentencesToSay(lesson) === null ||
    progress.data === undefined
  ) {
    return null;
  }
  const known = progress.data.find((each) => each.lessonId === lesson.id) ?? {
    lessonId: lesson.id,
    said: [],
  };
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3} className="panel">
      <Heading level={2} id={headingId}>
        Câu mẫu của bài
      </Heading>
      <Text as="p">{standing(lesson, known)}</Text>
      <ProgressBar
        label="Số câu đã tự nói"
        isLabelHidden
        variant="success"
        value={known.said.length}
        max={lesson.sentences.length}
      />
      <List>
        {lesson.sentences.map(({ english, meaning }) => (
          <ListItem
            key={english}
            label={<span lang="en">{english}</span>}
            description={<Text color="secondary">{meaning}</Text>}
            endContent={
              known.said.includes(english) && (
                <Badge variant="success" label="Đã tự nói" />
              )
            }
          />
        ))}
      </List>
      <PracticeLeft lessonId={lesson.id} left={sentencesLeftOf(known)} />
    </Stack>
  );
}
