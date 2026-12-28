import { z } from 'zod';

/** The most messages of an exchange sent at once, and how long each may be. */
export const CHAT_LIMITS = {
  messages: 20,
  question: 500,
  reply: 4000,
} as const;

const line = (maxLength: number) => z.string().trim().min(1).max(maxLength);

export const chatMessageSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('user'), text: line(CHAT_LIMITS.question) }),
  z.object({ role: z.literal('tutor'), text: line(CHAT_LIMITS.reply) }),
]);

export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** Body of a chat request: the exchange so far, ending with a question. */
export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(CHAT_LIMITS.messages)
    .refine((messages) => messages.at(-1)?.role === 'user', {
      message: 'The last message must be the User’s.',
    }),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** Body of the response: what the tutor writes back. */
export const chatReplySchema = z.object({ reply: z.string().min(1) });

export type ChatReply = z.infer<typeof chatReplySchema>;
