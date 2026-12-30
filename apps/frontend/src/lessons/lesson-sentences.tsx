import { Badge } from '@astryxdesign/core/Badge';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  isLessonDone,
  type Lesson,
  lessonById,
  sentencesToSay,
} from '@open-lang/shared';
import { useId } from 'react';
import '@/layout/page.css';
import { useLessonProgress } from './use-lesson-history';

/** How far the Member is with the lesson, in words. */
function standing(lesson: Lesson, said: readonly string[]): string {
  const count = `Bạn đã tự nói được ${String(said.length)}/${String(lesson.sentences.length)} câu.`;
  return isLessonDone(lesson, said, false)
    ? `${count} Bài này đã xong.`
    : `${count} Tự nói được ${String(sentencesToSay(lesson))} câu là xong bài.`;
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
  const said =
    progress.data.find((known) => known.lessonId === lesson.id)?.said ?? [];
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3} className="panel">
      <Heading level={2} id={headingId}>
        Câu mẫu của bài
      </Heading>
      <Text as="p">{standing(lesson, said)}</Text>
      <ProgressBar
        label="Số câu đã tự nói"
        isLabelHidden
        variant="success"
        value={said.length}
        max={lesson.sentences.length}
      />
      <List>
        {lesson.sentences.map(({ english, meaning }) => (
          <ListItem
            key={english}
            label={<span lang="en">{english}</span>}
            description={<Text color="secondary">{meaning}</Text>}
            endContent={
              said.includes(english) && (
                <Badge variant="success" label="Đã tự nói" />
              )
            }
          />
        ))}
      </List>
    </Stack>
  );
}
