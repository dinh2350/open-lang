import { z } from 'zod';
import { levelSchema } from './conversation-report.ts';

/** How many weeks back the progress looks, and how many items it names. */
export const PROGRESS_WEEKS = 8;
export const PROGRESS_MISSED_ITEMS = 10;

/** What the User did lately and what they forget most. */
export const progressSchema = z.object({
  /** The lessons of the last weeks, oldest first. */
  lessons: z.array(
    z.object({
      at: z.iso.datetime(),
      /** The seconds the User spoke; null when they cannot be measured. */
      spokenSeconds: z.number().int().min(0).nullable(),
    }),
  ),
  /** The items the User forgot, the ones forgotten most first. */
  missed: z.array(
    z.object({
      english: z.string().min(1),
      meaning: z.string().min(1),
      lapses: z.number().int().min(1),
    }),
  ),
  /** The scores of the latest level check that has them; null before one. */
  level: levelSchema.nullable(),
});

export type Progress = z.infer<typeof progressSchema>;

/**
 * What the days in a row and the points are counted from: every lesson that was
 * long enough, as short as it can be said. The days are those of the device,
 * so the page counts them.
 */
export const habitSchema = z.object({
  /** Whether the User had any Conversation yet, a short one too. */
  hasStarted: z.boolean(),
  lessons: z.array(
    z.object({
      createdAt: z.iso.datetime(),
      durationSeconds: z.number().int().min(0),
    }),
  ),
});

export type Habit = z.infer<typeof habitSchema>;
