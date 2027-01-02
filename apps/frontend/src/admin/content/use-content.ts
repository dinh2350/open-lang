import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type AuthorizedFetch, useAuth } from '@/auth/auth-context';
import { CATALOG_KEY } from '@/lessons/use-catalog';
import { WORDS_KEY } from '@/words/use-words';
import { ContentError, fetchContent, fetchTopic } from './content-api';

const CONTENT_KEY = ['admin', 'content'] as const;

/** Every path with its stages and topics, and how many lessons each has. */
export function useContent() {
  const { authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [...CONTENT_KEY, 'tree'],
    queryFn: () => fetchContent(authorizedFetch),
    retry: false,
  });
}

/** One topic with its lessons. */
export function useTopicContent(id: string) {
  const { authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [...CONTENT_KEY, 'topic', id],
    queryFn: () => fetchTopic(authorizedFetch, id),
    retry: false,
  });
}

/**
 * A change to the lessons. Done or refused, what is shown is read again: a
 * refusal often means that someone else has changed it. So is what the
 * learning pages keep.
 */
export function useContentChange<Variables, Result>(
  change: (
    authorizedFetch: AuthorizedFetch,
    variables: Variables,
  ) => Promise<Result>,
) {
  const { authorizedFetch } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: Variables) => change(authorizedFetch, variables),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CONTENT_KEY }),
        queryClient.invalidateQueries({ queryKey: [CATALOG_KEY] }),
        queryClient.invalidateQueries({ queryKey: [WORDS_KEY] }),
      ]),
  });
}

/** What to say of a failed change: by its status, or that it failed. */
export function failureText(
  error: Error,
  texts: Readonly<Record<number, string>> = {},
): string {
  const known = error instanceof ContentError ? texts[error.status] : undefined;
  return known ?? 'Có lỗi. Hãy thử lại.';
}
