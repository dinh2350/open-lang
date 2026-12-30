import { z } from 'zod';

/** The most lessons a User keeps: each one costs a model call to write. */
export const MAX_USER_LESSONS = 20;

/** The longest goal a User may type for a lesson. */
export const LESSON_GOAL_LIMIT = 200;

/** What the id a written lesson is started with has before its uuid. */
export const USER_LESSON_PREFIX = 'mine-';

/** The id a written lesson is started with: `mine-` and its uuid. */
export const USER_LESSON_ID = /^mine-[0-9a-f-]{36}$/;

const line = (maxLength: number) => z.string().trim().min(1).max(maxLength);

/** What a written lesson holds: the shape of a lesson of the path. */
export const lessonContentSchema = z.object({
  title: line(80),
  goal: line(200),
  sentences: z
    .array(z.object({ english: line(200), meaning: line(200) }))
    .min(3)
    .max(6),
  tasks: z.array(line(120)).min(2).max(3),
});

export type LessonContent = z.infer<typeof lessonContentSchema>;

/** One lesson written for the User, as they see it. */
export const userLessonSchema = lessonContentSchema.extend({
  id: z.string().min(1),
});

export type UserLesson = z.infer<typeof userLessonSchema>;

/** Body of the response that lists the User's written lessons, newest first. */
export const userLessonListSchema = z.object({
  lessons: z.array(userLessonSchema),
});

export type UserLessonList = z.infer<typeof userLessonListSchema>;

/** Body of a request to write a lesson; a blank goal lets the model choose. */
export const writeLessonRequestSchema = z.object({
  goal: z.string().trim().max(LESSON_GOAL_LIMIT).default(''),
});

export type WriteLessonRequest = z.infer<typeof writeLessonRequestSchema>;
