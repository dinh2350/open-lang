import { z } from 'zod';
import { lessonBriefSchema } from './catalog.ts';
import { characterIdSchema } from './characters.ts';
import { NOTE_LIMITS } from './note.ts';

/** The version of the brief the backend writes and the Agent reads. */
export const LEARNER_BRIEF_VERSION = 1;

/**
 * What the brief may hold: the most items, and the most bytes of its JSON
 * (the room metadata it travels in has a size limit).
 */
export const LEARNER_BRIEF_LIMITS = { items: 40, bytes: 4096 } as const;

/** How many sentences the Member got wrong before a lesson starts with. */
export const WARM_UP_SENTENCES = 2;

/** Whether the Member is still learning an item or has mastered it. */
export const learnerItemStatusSchema = z.enum(['learning', 'mastered']);

export type LearnerItemStatus = z.infer<typeof learnerItemStatusSchema>;

/** One thing the Member keeps from their Notes: the English and what it means. */
export const learnerBriefItemSchema = z.object({
  /** The English to learn. */
  english: z.string().min(1).max(NOTE_LIMITS.english),
  /** What it means or why, in Vietnamese. */
  meaning: z.string().min(1).max(NOTE_LIMITS.meaning),
  status: learnerItemStatusSchema,
});

export type LearnerBriefItem = z.infer<typeof learnerBriefItemSchema>;

/** What the Agent is told about the Member before a Conversation starts. */
export const learnerBriefSchema = z.object({
  version: z.literal(LEARNER_BRIEF_VERSION),
  items: z.array(learnerBriefItemSchema).max(LEARNER_BRIEF_LIMITS.items),
  /**
   * What the Conversation is for, when it is not an ordinary lesson. An Agent
   * that does not know the field drops it and gives a lesson.
   */
  focus: z.enum(['review', 'assessment', 'retell']).optional(),
  /** What a lesson starts with: sentences the Member got wrong before. */
  warmUp: z
    .array(learnerBriefItemSchema.pick({ english: true, meaning: true }))
    .min(1)
    .max(WARM_UP_SENTENCES)
    .optional(),
  /**
   * The English of the only sentences of that lesson to practise, when the User
   * asked for the ones they have not said alone. An Agent that does not know
   * the field gives the whole lesson.
   */
  onlySentences: z.array(z.string().min(1)).min(1).optional(),
  /** The lesson the Conversation is, whole: the Agent has no catalog. */
  lesson: lessonBriefSchema.optional(),
  /**
   * Who teaches, when it is not the default character. One this version does
   * not know is left out, so the rest of the brief is still read.
   */
  character: characterIdSchema.optional().catch(undefined),
  /**
   * How long the Conversation may last, when the User's talk time of the day
   * has a limit. An Agent that does not know the field never ends it.
   */
  talkSeconds: z.number().int().positive().optional(),
});

export type LearnerBrief = z.infer<typeof learnerBriefSchema>;

/**
 * Read the brief out of the room metadata. It never throws: metadata that is
 * missing, is not JSON or does not match the contract gives `null`.
 */
export function parseLearnerBrief(
  metadata: string | undefined,
): LearnerBrief | null {
  let json: unknown;
  try {
    json = JSON.parse(metadata ?? '');
  } catch {
    return null;
  }
  const result = learnerBriefSchema.safeParse(json);
  return result.success ? result.data : null;
}
