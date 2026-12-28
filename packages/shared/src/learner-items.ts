import { z } from 'zod';

/**
 * Where an item stands for its User: due for review, still being learned, or
 * mastered.
 */
export const learnerItemGroupSchema = z.enum(['due', 'learning', 'mastered']);

export type LearnerItemGroup = z.infer<typeof learnerItemGroupSchema>;

/** One thing the tutor taught the User, as the Đã học page shows it. */
export const learnerItemViewSchema = z.object({
  english: z.string().min(1),
  /** What it means or why, in Vietnamese. */
  meaning: z.string().min(1),
  group: learnerItemGroupSchema,
  dueAt: z.iso.datetime(),
});

export type LearnerItemView = z.infer<typeof learnerItemViewSchema>;

/** Body of the response that lists the User's items. */
export const learnerItemListSchema = z.object({
  items: z.array(learnerItemViewSchema),
});

export type LearnerItemList = z.infer<typeof learnerItemListSchema>;
