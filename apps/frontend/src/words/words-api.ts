import {
  type TopicWords,
  topicWordsSchema,
  type WordTopics,
  wordTopicsSchema,
} from '@open-lang/shared';
import type { AuthorizedFetch } from '@/auth/auth-context';

const PATH = '/api/words/topics';

/** The topics that have words, in their paths and stages. */
export async function fetchWordTopics(
  authorizedFetch: AuthorizedFetch,
): Promise<WordTopics> {
  const response = await authorizedFetch(PATH);
  if (!response.ok) {
    throw new Error(`${PATH} failed with status ${String(response.status)}`);
  }
  return wordTopicsSchema.parse(await response.json());
}

/** The words of a topic; null when there is no such topic. */
export async function fetchTopicWords(
  authorizedFetch: AuthorizedFetch,
  id: string,
): Promise<TopicWords | null> {
  const path = `${PATH}/${encodeURIComponent(id)}`;
  const response = await authorizedFetch(path);
  // A `400` is for an address that was typed wrong.
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return topicWordsSchema.parse(await response.json());
}
