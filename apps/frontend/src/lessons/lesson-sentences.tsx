import { Badge } from '@astryxdesign/core/Badge';
import { Heading } from '@astryxdesign/core/Heading';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  countLeft,
  type LessonProgress,
  sentencesToSay,
} from '@open-lang/shared';
import { useId } from 'react';
import '@/layout/page.css';
import { PracticeLeft } from './practice-left';
import { useLesson } from './use-catalog';
import { useLessonProgress } from './use-lesson-history';

type Standing = Pick<
  LessonProgress,
  'kind' | 'sentenceCount' | 'said' | 'masteredAt'
>;

/** How far the Member is with the lesson, in words. */
function wordsFor(standing: Standing): string {
  const count = `Bạn đã tự nói được ${String(standing.said.length)}/${String(standing.sentenceCount)} câu.`;
  return standing.masteredAt !== undefined
    ? `${count} Bạn đã thành thạo bài này.`
    : `${count} Tự nói được ${String(sentencesToSay(standing))} câu là thành thạo.`;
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
  const { data: lesson } = useLesson(lessonId);
  if (!lesson || lesson.kind === 'role_play' || progress.data === undefined) {
    return null;
  }
  const begun = progress.data.find((each) => each.lessonId === lesson.id);
  const known: Standing = begun ?? {
    kind: lesson.kind,
    sentenceCount: lesson.sentences.length,
    said: [],
  };
  return (
    <Stack as="section" aria-labelledby={headingId} gap={3} className="panel">
      <Heading level={2} id={headingId}>
        Câu mẫu của bài
      </Heading>
      <Text as="p">{wordsFor(known)}</Text>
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
      <PracticeLeft
        lessonId={lesson.id}
        left={begun === undefined ? 0 : countLeft(begun)}
      />
    </Stack>
  );
}
