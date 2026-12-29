import { lessonById } from '@open-lang/shared';
import { http, HttpResponse } from 'msw';
import { backend } from './backend';
import { summaryOf } from './conversations-backend';

/** A sitting long enough to count as a lesson that day. */
const LONG_SITTING = 200;

/** The Member had one sitting of each of these lessons, oldest first. */
export function hadLessons(
  ids: readonly string[],
  durationSeconds = LONG_SITTING,
): void {
  backend.use(
    http.get('/api/conversations', () =>
      HttpResponse.json({
        conversations: ids.map((lessonId, index) =>
          summaryOf(`conversation-${String(index + 1)}`, {
            lessonId,
            durationSeconds,
          }),
        ),
      }),
    ),
  );
}

/** The Member said the first `count` sentences of each lesson on their own. */
export function saidAloneOf(counts: Readonly<Record<string, number>>): void {
  backend.use(
    http.get('/api/learner/lessons', () =>
      HttpResponse.json({
        lessons: Object.entries(counts).map(([lessonId, count]) => ({
          lessonId,
          said: (lessonById(lessonId)?.sentences ?? [])
            .slice(0, count)
            .map(({ english }) => english),
        })),
      }),
    ),
  );
}

/** The Member had these lessons and said all their sentences on their own. */
export function didLessons(ids: readonly string[]): void {
  hadLessons(ids);
  saidAloneOf(Object.fromEntries(ids.map((id) => [id, Infinity])));
}
