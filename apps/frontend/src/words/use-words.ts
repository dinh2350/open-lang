import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { fetchTopicWords, fetchWordTopics } from './words-api';

/** What the cached words are kept under. */
export const WORDS_KEY = 'words';

/** Words seldom change: they are not fetched on each page. */
const KEPT = { staleTime: 5 * 60_000, retry: false } as const;

export function useWordTopics() {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [WORDS_KEY, user?.id, 'topics'],
    queryFn: () => fetchWordTopics(authorizedFetch),
    ...KEPT,
  });
}

export function useTopicWords(id: string) {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [WORDS_KEY, user?.id, 'topic', id],
    queryFn: () => fetchTopicWords(authorizedFetch, id),
    ...KEPT,
  });
}
