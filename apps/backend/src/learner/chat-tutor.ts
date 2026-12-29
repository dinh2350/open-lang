import { CHAT_LIMITS, type ChatMessage } from '@open-lang/shared';
import OpenAI from 'openai';
import type { GoogleClient } from '../reports/google-report-model.js';
import type { OpenAiClient } from '../reports/openai-report-model.js';
import { answerFromProvider } from '../reports/provider-answer.js';
import {
  DEFAULT_LEARNER_MODEL,
  type LearnerEnv,
} from './create-learner-model.js';
import { createGoogleClient } from '../reports/google-client.js';

/** The injection token of the configured ChatTutor. */
export const CHAT_TUTOR = Symbol('CHAT_TUTOR');

/** Answers the User's written questions about English. */
export interface ChatTutor {
  reply(messages: readonly ChatMessage[]): Promise<string>;
}

/** The model failed, or gave no answer. */
export class ChatTutorError extends Error {}

const TIMEOUT_MS = 30_000;

const SYSTEM_PROMPT = `You are an English tutor answering a Vietnamese office worker in a text chat.
Answer in Vietnamese, with English examples where they help. Keep an answer under 120 words.
Only help with learning English. Do not use Markdown.`;

async function replyFrom(
  provider: string,
  ask: () => Promise<string | undefined>,
): Promise<string> {
  const answer = await answerFromProvider(
    { provider, subject: 'chat reply', errorClass: ChatTutorError },
    ask,
  );
  // Cut so the reply can be sent back with the next question.
  return answer.trim().slice(0, CHAT_LIMITS.reply);
}

/** Chats with a Gemini model, through the Gemini API. */
export class GoogleChatTutor implements ChatTutor {
  constructor(
    private readonly client: GoogleClient,
    private readonly model: string,
  ) {}

  reply(messages: readonly ChatMessage[]): Promise<string> {
    return replyFrom('Google', async () => {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: messages.map(({ role, text }) => ({
          role: role === 'tutor' ? 'model' : 'user',
          parts: [{ text }],
        })),
        config: {
          systemInstruction: SYSTEM_PROMPT,
          httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 1 } },
        },
      });
      return response.text;
    });
  }
}

/** Chats with an OpenAI model, through its Responses API. */
export class OpenAiChatTutor implements ChatTutor {
  constructor(
    private readonly client: OpenAiClient,
    private readonly model: string,
  ) {}

  reply(messages: readonly ChatMessage[]): Promise<string> {
    return replyFrom('OpenAI', async () => {
      const response = await this.client.responses.create(
        {
          model: this.model,
          instructions: SYSTEM_PROMPT,
          input: messages.map(({ role, text }) => ({
            role: role === 'tutor' ? ('assistant' as const) : ('user' as const),
            content: text,
          })),
        },
        { timeout: TIMEOUT_MS, maxRetries: 0 },
      );
      return response.output_text;
    });
  }
}

/** A canned reply for tests and for running without a real model. */
export class FakeChatTutor implements ChatTutor {
  reply(messages: readonly ChatMessage[]): Promise<string> {
    return Promise.resolve(`Trả lời thử: ${messages.at(-1)?.text ?? ''}`);
  }
}

/** Makes the ChatTutor for the Provider that `LEARNER_PROVIDER` names. */
export function createChatTutor(env: LearnerEnv): ChatTutor {
  switch (env.LEARNER_PROVIDER) {
    case 'openai':
      return new OpenAiChatTutor(
        new OpenAI({ apiKey: env.OPENAI_API_KEY }),
        env.LEARNER_MODEL ?? DEFAULT_LEARNER_MODEL.openai,
      );
    case 'google':
      return new GoogleChatTutor(
        createGoogleClient(env.GOOGLE_API_KEY),
        env.LEARNER_MODEL ?? DEFAULT_LEARNER_MODEL.google,
      );
    case 'fake':
      return new FakeChatTutor();
  }
}
