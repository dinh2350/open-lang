import { z } from 'zod';
import { isTopicTest, type Lesson } from './lessons.ts';
import { saysSentence } from './sentence-match.ts';

/** A shorter Conversation is a try: no day of study, and no lesson learned. */
export const LESSON_SECONDS = 180;

/** How far the User is with one lesson, over all its sittings. */
export const lessonProgressSchema = z.object({
  lessonId: z.string().min(1),
  /** The English of the sentences, in the order of the lesson. */
  said: z.array(z.string().min(1)),
  /** When the User first spent long enough on it; never of a topic test. */
  learnedAt: z.iso.datetime().optional(),
  /** When the User had said enough of it alone. */
  masteredAt: z.iso.datetime().optional(),
});

export type LessonProgress = z.infer<typeof lessonProgressSchema>;

/** Body of the response that lists the lessons the User has begun. */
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

/** The share of a lesson's sentences to say alone to master it. */
const SHARE_TO_SAY = 2 / 3;
/** The test of a topic asks for eight of its sentences. */
const MOST_TO_SAY = 6;

/**
 * How many of its sentences the User has to say alone to master the
 * lesson; null for a role play, whose sentences are only there to help.
 */
export function sentencesToSay(lesson: Lesson): number | null {
  if (lesson.role !== undefined) return null;
  const share = Math.ceil(lesson.sentences.length * SHARE_TO_SAY);
  return isTopicTest(lesson) ? Math.min(MOST_TO_SAY, share) : share;
}

const countSaid = (lesson: Lesson, said: readonly string[]): number => {
  const own = new Set(lesson.sentences.map(({ english }) => english));
  return said.filter((sentence) => own.has(sentence)).length;
};

/**
 * Whether the lesson is mastered: the User said enough of its sentences alone.
 * Never so for a role play, which can only be learned.
 */
export function isLessonMastered(
  lesson: Lesson,
  said: readonly string[],
): boolean {
  const enough = sentencesToSay(lesson);
  return enough !== null && countSaid(lesson, said) >= enough;
}

/**
 * The sentences of the lesson the User has not said alone yet. None for a role
 * play or a topic test, which are had whole.
 */
export function sentencesLeft(
  lesson: Lesson,
  said: readonly string[],
): Lesson['sentences'] {
  if (lesson.role !== undefined || isTopicTest(lesson)) return [];
  return lesson.sentences.filter(({ english }) => !said.includes(english));
}
