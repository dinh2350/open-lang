import { isLessonMastered, type LessonProgress } from '@open-lang/shared';
import { http, HttpResponse } from 'msw';
import { backend } from './backend';
import { placedLesson } from './catalog-backend';
import { habitOf, summaryOf } from './conversations-backend';

/** A sitting long enough to count as a lesson that day. */
const LONG_SITTING = 200;
const REACHED_AT = '2026-12-01T08:00:00.000Z';

function progressIs(lessons: readonly LessonProgress[]): void {
  backend.use(
    http.get('/api/learner/lessons', () => HttpResponse.json({ lessons })),
  );
}

/** How far the Member is who said the first `count` sentences alone. */
function progressOf(
  lessonId: string,
  count: number,
  isLearned: boolean,
): LessonProgress {
  const { lesson, pathSlug } = placedLesson(lessonId);
  const said = lesson.sentences.slice(0, count).map(({ english }) => english);
  return {
    lessonId,
    kind: lesson.kind,
    title: lesson.title,
    pathSlug,
    topicId: lesson.topicId,
    sentenceCount: lesson.sentences.length,
    said,
    ...(isLearned && lesson.kind !== 'test' && { learnedAt: REACHED_AT }),
    ...(isLessonMastered(lesson, said) && { masteredAt: REACHED_AT }),
  };
}

function sittingsAre(ids: readonly string[]): void {
  const conversations = ids.map((lessonId, index) =>
    summaryOf(`conversation-${String(index + 1)}`, {
      lessonId,
      durationSeconds: LONG_SITTING,
    }),
  );
  backend.use(
    http.get('/api/conversations', () => HttpResponse.json({ conversations })),
    http.get('/api/learner/habit', () =>
      HttpResponse.json(habitOf(conversations)),
    ),
  );
}

/**
 * The Member had one long sitting of each of these lessons, oldest first, and
 * said the first `saidAlone` sentences of each on their own.
 */
export function hadLessons(ids: readonly string[], saidAlone = 0): void {
  sittingsAre(ids);
  progressIs(ids.map((id) => progressOf(id, saidAlone, true)));
}

/**
 * The Member said the first `count` sentences of each lesson on their own, in
 * sittings too short to learn it.
 */
export function saidAloneOf(counts: Readonly<Record<string, number>>): void {
  progressIs(
    Object.entries(counts).map(([id, count]) => progressOf(id, count, false)),
  );
}

/** The Member had these lessons and said all their sentences on their own. */
export function didLessons(ids: readonly string[]): void {
  hadLessons(ids, Infinity);
}
