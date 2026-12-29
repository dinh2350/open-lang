import { z } from 'zod';
import { isTopicTest, type Lesson } from './lessons.ts';
import { saysSentence } from './sentence-match.ts';

/** What the User has said alone of one lesson, over all its sittings. */
export const lessonProgressSchema = z.object({
  lessonId: z.string().min(1),
  /** The English of the sentences, in the order of the lesson. */
  said: z.array(z.string().min(1)),
});

export type LessonProgress = z.infer<typeof lessonProgressSchema>;

/** Body of the response that lists the lessons the User said something of. */
export const lessonProgressListSchema = z.object({
  lessons: z.array(lessonProgressSchema),
});

export type LessonProgressList = z.infer<typeof lessonProgressListSchema>;

interface SpokenTurn {
  readonly role: 'agent' | 'user';
  readonly text: string;
}

/**
 * The sentences the User said on their own in a Conversation: in a turn of
 * theirs, while the last thing the tutor said does not have the sentence.
 * Repeating after the tutor proves nothing.
 */
export function saidAlone(
  sentences: readonly string[],
  turns: readonly SpokenTurn[],
): string[] {
  const said = new Set<string>();
  let tutorSaid = '';
  for (const { role, text } of turns) {
    if (role === 'agent') {
      tutorSaid = text;
      continue;
    }
    for (const sentence of sentences) {
      if (
        !said.has(sentence) &&
        saysSentence(text, sentence) &&
        !saysSentence(tutorSaid, sentence)
      ) {
        said.add(sentence);
      }
    }
  }
  return sentences.filter((sentence) => said.has(sentence));
}

/** The share of a lesson's sentences to say alone before it is done. */
const SHARE_TO_SAY = 2 / 3;
/** The test of a topic asks for eight of its sentences. */
const MOST_TO_SAY = 6;

/**
 * How many of its sentences the User has to say alone for the lesson to be
 * done; null for a role play, whose sentences are only there to help.
 */
export function sentencesToSay(lesson: Lesson): number | null {
  if (lesson.role !== undefined) return null;
  const share = Math.ceil(lesson.sentences.length * SHARE_TO_SAY);
  return isTopicTest(lesson) ? Math.min(MOST_TO_SAY, share) : share;
}

/**
 * Whether the lesson is done: the User said enough of its sentences alone. A
 * role play is done once the User spent long enough on it.
 */
export function isLessonDone(
  lesson: Lesson,
  said: readonly string[],
  hasLongSitting: boolean,
): boolean {
  const enough = sentencesToSay(lesson);
  if (enough === null) return hasLongSitting;
  const own = new Set(lesson.sentences.map(({ english }) => english));
  return said.filter((sentence) => own.has(sentence)).length >= enough;
}
