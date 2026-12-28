import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { LESSON_GOAL_LIMIT, type UserLesson } from '@open-lang/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SyntheticEvent, useId, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import {
  deleteMyLesson,
  fetchMyLessons,
  TooManyLessonsError,
  writeMyLesson,
} from './my-lessons-api';

/** What is said when a lesson could not be written. */
function writeFailure(error: Error): string {
  return error instanceof TooManyLessonsError
    ? 'Bạn đã giữ đủ số bài. Xoá bớt rồi soạn tiếp.'
    : 'Không soạn được bài. Hãy thử lại sau.';
}

/**
 * Lessons written for the Member: they type what they want to learn, read
 * the sentences the model wrote, and learn or delete the lesson.
 */
export function MyLessons() {
  const { user, authorizedFetch } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['user-lessons', user?.id];
  const headingId = useId();
  const [goal, setGoal] = useState('');
  const lessons = useQuery({
    queryKey,
    queryFn: () => fetchMyLessons(authorizedFetch),
    retry: false,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const write = useMutation({
    mutationFn: (wanted: string) => writeMyLesson(authorizedFetch, wanted),
    onSuccess: () => {
      setGoal('');
      return refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteMyLesson(authorizedFetch, id),
    onSettled: refresh,
  });

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    write.mutate(goal.trim());
  }

  return (
    <Stack as="section" className="tile" aria-labelledby={headingId} gap={4}>
      <Heading level={2} id={headingId}>
        Bài của tôi
      </Heading>
      <form onSubmit={submit} style={{ alignSelf: 'stretch' }}>
        <HStack gap={2} align="end">
          <div className="grow">
            <TextInput
              label="Bạn muốn học gì?"
              placeholder="Ví dụ: xin nghỉ phép. Để trống cũng được."
              width="100%"
              value={goal}
              onChange={(typed) => {
                setGoal(typed.slice(0, LESSON_GOAL_LIMIT));
              }}
            />
          </div>
          <Button
            label="Soạn bài"
            variant="primary"
            className="fit"
            type="submit"
            isLoading={write.isPending}
          />
        </HStack>
      </form>
      {write.error !== null && (
        <Banner status="error" role="alert" title={writeFailure(write.error)} />
      )}
      {(lessons.error !== null || remove.error !== null) && (
        <Banner
          status="error"
          role="alert"
          title="Có lỗi với bài của bạn. Hãy thử lại sau."
        />
      )}
      {(lessons.data?.length ?? 0) > 0 && (
        <ul className="card-grid" style={{ alignSelf: 'stretch' }}>
          {lessons.data?.map((lesson) => (
            <MyLessonRow
              key={lesson.id}
              lesson={lesson}
              onDelete={() => {
                remove.mutate(lesson.id);
              }}
            />
          ))}
        </ul>
      )}
    </Stack>
  );
}

function MyLessonRow({
  lesson,
  onDelete,
}: {
  readonly lesson: UserLesson;
  readonly onDelete: () => void;
}) {
  const titleId = useId();
  return (
    <li className="tile" aria-labelledby={titleId}>
      <Heading level={3} id={titleId}>
        {lesson.title}
      </Heading>
      <Text as="p" color="secondary">
        {lesson.goal}
      </Text>
      {lesson.sentences.map((sentence) => (
        <Text as="p" key={sentence.english}>
          <span lang="en">{sentence.english}</span>
          {` · ${sentence.meaning}`}
        </Text>
      ))}
      <HStack gap={3} align="center">
        <Link href={`/?lesson=${lesson.id}`} className="tile-action">
          Học bài này
        </Link>
        <Button
          label={`Xoá ${lesson.title}`}
          size="sm"
          variant="ghost"
          onClick={onDelete}
        />
      </HStack>
    </li>
  );
}
