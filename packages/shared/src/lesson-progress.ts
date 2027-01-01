import { z } from 'zod';
import {
  type CatalogLesson,
  type LessonKind,
  lessonKindSchema,
  pathSlugSchema,
} from './catalog.ts';
import { saysSentence } from './sentence-match.ts';

/** A shorter Conversation is a try: no day of study, and no lesson learned. */
export const LESSON_SECONDS = 180;

/** How far the User is with one lesson, over all its sittings. */
export const lessonProgressSchema = z.object({
  lessonId: z.string().min(1),
  kind: lessonKindSchema,
  title: z.string().min(1),
  /** Where the lesson is: its path, and its topic there. */
  pathSlug: pathSlugSchema,
  topicId: z.string().min(1),
  sentenceCount: z.number().int().min(1),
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
export function sentencesToSay({
  kind,
  sentenceCount,
}: {
  readonly kind: LessonKind;
  readonly sentenceCount: number;
}): number | null {
  if (kind === 'role_play') return null;
  const share = Math.ceil(sentenceCount * SHARE_TO_SAY);
  return kind === 'test' ? Math.min(MOST_TO_SAY, share) : share;
}

/**
 * Whether the lesson is mastered: the User said enough of its sentences alone.
 * Never so for a role play, which can only be learned.
 */
export function isLessonMastered(
  { kind, sentences }: Pick<CatalogLesson, 'kind' | 'sentences'>,
  said: readonly string[],
): boolean {
  const enough = sentencesToSay({ kind, sentenceCount: sentences.length });
  const own = sentences.filter(({ english }) => said.includes(english));
  return enough !== null && own.length >= enough;
}

/**
 * The sentences of the lesson the User has not said alone yet. None for a role
 * play or a topic test, which are had whole.
 */
export function sentencesLeft(
  { kind, sentences }: Pick<CatalogLesson, 'kind' | 'sentences'>,
  said: readonly string[],
): CatalogLesson['sentences'] {
  if (kind !== 'lesson') return [];
  return sentences.filter(({ english }) => !said.includes(english));
}

/** How many sentences are left to say of a lesson begun; none once mastered. */
export function countLeft({
  kind,
  sentenceCount,
  said,
  masteredAt,
}: LessonProgress): number {
  if (kind !== 'lesson' || masteredAt !== undefined) return 0;
  return sentenceCount - said.length;
}
