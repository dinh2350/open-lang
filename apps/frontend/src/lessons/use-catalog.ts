import { lessonIdSchema, pathSlugSchema } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import {
  fetchLesson,
  fetchOutline,
  fetchPaths,
  fetchStageSentences,
} from './catalog-api';

/** What the cached paths and lessons are kept under. */
export const CATALOG_KEY = 'catalog';

/** Lessons seldom change, and a path is long: it is not fetched on each page. */
const KEPT = { staleTime: 5 * 60_000, retry: false } as const;

/** The paths there are to learn. */
export function usePaths() {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [CATALOG_KEY, user?.id, 'paths'],
    queryFn: () => fetchPaths(authorizedFetch),
    ...KEPT,
  });
}

/** The path with this slug, once there is one; null when there is no such path. */
export function useOutline(slug: string | undefined) {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [CATALOG_KEY, user?.id, 'path', slug],
    queryFn: () => fetchOutline(authorizedFetch, slug ?? ''),
    enabled: pathSlugSchema.safeParse(slug).success,
    ...KEPT,
  });
}

/** The lesson or topic test with this id; null when there is no such lesson. */
export function useLesson(id: string | undefined) {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [CATALOG_KEY, user?.id, 'lesson', id],
    queryFn: () => fetchLesson(authorizedFetch, id ?? ''),
    enabled: lessonIdSchema.safeParse(id).success,
    ...KEPT,
  });
}

export function useStageSentences(stageId: string | undefined) {
  const { user, authorizedFetch } = useAuth();
  return useQuery({
    queryKey: [CATALOG_KEY, user?.id, 'sentences', stageId],
    queryFn: () => fetchStageSentences(authorizedFetch, stageId ?? ''),
    enabled: stageId !== undefined,
    ...KEPT,
  });
}
