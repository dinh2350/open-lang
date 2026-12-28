import { z } from 'zod';

/** The longest line that is translated at once. */
export const TRANSLATION_LIMIT = 600;

/** Body of a request to translate a line the tutor said into Vietnamese. */
export const translateRequestSchema = z.object({
  text: z.string().trim().min(1).max(TRANSLATION_LIMIT),
});

export type TranslateRequest = z.infer<typeof translateRequestSchema>;

/** Body of the response: what the line means. */
export const translationSchema = z.object({ meaning: z.string().min(1) });

export type Translation = z.infer<typeof translationSchema>;
