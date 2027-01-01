import {
  type CatalogLesson,
  catalogLessonSchema,
  pathListSchema,
  type PathOutline,
  pathOutlineSchema,
  type PathSummary,
  type Sentence,
  stageSentencesSchema,
} from '@open-lang/shared';
import type { AuthorizedFetch } from '@/auth/auth-context';

/** What the backend has there; null when it has nothing published there. */
async function fetchPart(
  authorizedFetch: AuthorizedFetch,
  part: string,
): Promise<unknown> {
  const path = `/api/catalog/${part}`;
  const response = await authorizedFetch(path);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return response.json();
}

/** The paths that have something to learn. */
export async function fetchPaths(
  authorizedFetch: AuthorizedFetch,
): Promise<PathSummary[]> {
  return pathListSchema.parse(await fetchPart(authorizedFetch, 'paths')).paths;
}

/** A path with its stages, topics and lessons. */
export async function fetchOutline(
  authorizedFetch: AuthorizedFetch,
  slug: string,
): Promise<PathOutline | null> {
  return pathOutlineSchema
    .nullable()
    .parse(
      await fetchPart(authorizedFetch, `paths/${encodeURIComponent(slug)}`),
    );
}

/** A lesson of a path, or the test of a topic, whole. */
export async function fetchLesson(
  authorizedFetch: AuthorizedFetch,
  id: string,
): Promise<CatalogLesson | null> {
  return catalogLessonSchema
    .nullable()
    .parse(await fetchPart(authorizedFetch, `lessons/${id}`));
}

/** Every sentence the lessons of a stage teach. */
export async function fetchStageSentences(
  authorizedFetch: AuthorizedFetch,
  stageId: string,
): Promise<Sentence[]> {
  const body = await fetchPart(authorizedFetch, `stages/${stageId}/sentences`);
  return stageSentencesSchema.nullable().parse(body)?.sentences ?? [];
}
