import { type Minutes, minutesSchema } from '@open-lang/shared';
import { z } from 'zod';

const oldPointSchema = z
  .object({ text: z.string(), lineId: z.string().nullable() })
  .transform(({ text, lineId }) => ({
    text,
    isMine: false,
    lineIds: lineId === null ? [] : [lineId],
  }));

/** Minutes as they were stored until January 2027: lists and no sections. */
const oldMinutesSchema = z
  .object({
    summary: z.string(),
    keyPoints: z.array(oldPointSchema),
    decisions: z.array(oldPointSchema),
    tasks: z.array(
      z.intersection(
        oldPointSchema,
        z.object({
          id: z.string(),
          owner: z.string().nullable(),
          due: z.string().nullable(),
        }),
      ),
    ),
    openQuestions: z.array(oldPointSchema),
    email: minutesSchema.shape.email,
  })
  .transform(
    ({ summary, decisions, keyPoints, openQuestions, tasks, email }) => ({
      summary,
      sections: [
        { heading: 'Đã quyết định', points: decisions },
        { heading: 'Ý chính', points: keyPoints },
        { heading: 'Còn bỏ ngỏ', points: openQuestions },
      ].filter(({ points }) => points.length > 0),
      tasks,
      email,
    }),
  );

/** The minutes a Meeting stores, in whichever shape it stored them. */
export function readMinutes(stored: unknown): Minutes {
  return z.union([minutesSchema, oldMinutesSchema]).parse(stored);
}
