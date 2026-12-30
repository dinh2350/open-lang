import { z } from 'zod';

/** The kinds of mistake that are counted, each one thing to practise. */
export const MISTAKE_GROUPS = [
  { id: 'tense', title: 'Thì của động từ', english: 'verb tense' },
  {
    id: 'agreement',
    title: 'Chia động từ theo chủ ngữ',
    english: 'subject-verb agreement',
  },
  { id: 'article', title: 'Mạo từ a, an, the', english: 'articles' },
  { id: 'plural', title: 'Số ít và số nhiều', english: 'singular and plural' },
  {
    id: 'preposition',
    title: 'Giới từ',
    english: 'a wrong, missing or needless preposition',
  },
  { id: 'word-order', title: 'Trật tự từ', english: 'word order' },
  {
    id: 'word-form',
    title: 'Dạng của từ',
    english: 'word form, such as "to do" or "doing", "bored" or "boring"',
  },
  {
    id: 'question',
    title: 'Câu hỏi và câu phủ định',
    english: 'questions and negatives',
  },
  {
    id: 'missing-word',
    title: 'Thiếu từ trong câu',
    english: 'a missing word, such as the subject or "be"',
  },
  { id: 'word-choice', title: 'Chọn từ', english: 'word choice' },
] as const;

export const mistakeGroupSchema = z.enum(
  MISTAKE_GROUPS.map((group) => group.id),
);

export type MistakeGroup = z.infer<typeof mistakeGroupSchema>;

/** The title of a group, in Vietnamese for the Member or in English. */
export function mistakeGroup(
  id: MistakeGroup,
): (typeof MISTAKE_GROUPS)[number] {
  const group = MISTAKE_GROUPS.find((candidate) => candidate.id === id);
  if (group === undefined) throw new Error(`There is no group "${id}".`);
  return group;
}

/** In how many Conversations a mistake comes back before a practice. */
export const CONVERSATIONS_BEFORE_PRACTICE = 3;

/** A kind of mistake the Member keeps making, worth a lesson of its own. */
export const practiceSuggestionSchema = z.object({
  group: mistakeGroupSchema,
  /** In how many Conversations it was made since it was last practised. */
  conversations: z.number().int().min(1),
  /** What the Member said lately, and the right way to say it. */
  examples: z.array(
    z.object({ said: z.string().min(1), english: z.string().min(1) }),
  ),
});

export type PracticeSuggestion = z.infer<typeof practiceSuggestionSchema>;

/** Body of the response with the practice to offer now; null for none. */
export const practiceResponseSchema = z.object({
  suggestion: practiceSuggestionSchema.nullable(),
});

export type PracticeResponse = z.infer<typeof practiceResponseSchema>;

/** Body of a request for the lesson that practises a group. */
export const practiceRequestSchema = z.object({ group: mistakeGroupSchema });

export type PracticeRequest = z.infer<typeof practiceRequestSchema>;
