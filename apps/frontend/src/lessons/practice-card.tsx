import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { mistakeGroup, type UserLesson } from '@open-lang/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchPractice, requestPractice } from './practice-api';
import './practice-card.css';

/**
 * Offers a short lesson on the mistake the Member keeps making. Nothing waits
 * for it: Bắt đầu still gives the next lesson. Left out while loading, when it
 * fails and when no mistake keeps coming back.
 */
export function PracticeCard({
  onStart,
}: {
  readonly onStart: (lesson: UserLesson) => void;
}) {
  const { user, authorizedFetch } = useAuth();
  const queryClient = useQueryClient();
  const titleId = useId();
  const practice = useQuery({
    queryKey: ['practice', user?.id],
    queryFn: () => fetchPractice(authorizedFetch),
    retry: false,
  });
  const lesson = useMutation({
    mutationFn: (group: Parameters<typeof mistakeGroup>[0]) =>
      requestPractice(authorizedFetch, group),
    onSuccess: async (written) => {
      onStart(written);
      await queryClient.invalidateQueries({
        queryKey: ['user-lessons', user?.id],
      });
    },
  });
  const suggestion = practice.data;
  if (suggestion === undefined || suggestion === null) return null;
  const { group, conversations, examples } = suggestion;

  return (
    <section className="start-tile practice-card" aria-labelledby={titleId}>
      <h2 className="start-tile-title" id={titleId}>
        {`Học riêng: ${mistakeGroup(group).title}`}
      </h2>
      <Text as="p" color="secondary">
        {`Bạn gặp lỗi này trong ${String(conversations)} buổi gần đây. Học khoảng 5 phút, hoặc cứ học bài tiếp theo.`}
      </Text>
      <ul className="practice-examples">
        {examples.map(({ said, english }) => (
          <li key={said}>
            <span className="practice-side">Bạn nói</span>
            <span lang="en">{said}</span>
            <span className="practice-side">Nói đúng</span>
            <strong lang="en">{english}</strong>
          </li>
        ))}
      </ul>
      <Button
        label="Học ngay"
        variant="secondary"
        isLoading={lesson.isPending}
        onClick={() => {
          lesson.mutate(group);
        }}
      />
      {lesson.isError && (
        <Text as="p" role="alert">
          Chưa soạn được bài học. Hãy thử lại sau.
        </Text>
      )}
    </section>
  );
}
