import { describe, expect, it, vi } from 'vitest';
import {
  ChatTutorError,
  createChatTutor,
  FakeChatTutor,
  GoogleChatTutor,
  OpenAiChatTutor,
} from '../src/learner/chat-tutor.js';

const answering = (text: string | undefined) => {
  const generateContent = vi.fn().mockResolvedValue({ text });
  return { client: { models: { generateContent } }, generateContent };
};

const openAiAnswering = (output_text: string) => {
  const create = vi.fn().mockResolvedValue({ output_text });
  return { client: { responses: { create } }, create };
};

const messages = [
  { role: 'user' as const, text: 'When do I use "since"?' },
  { role: 'tutor' as const, text: 'With a point in time.' },
  { role: 'user' as const, text: 'Ví dụ?' },
];

describe('The chat tutor', () => {
  it('sends the whole exchange, oldest first, under its own rules', async () => {
    const { client, generateContent } = answering(' Since Monday. ');

    await expect(
      new GoogleChatTutor(client, 'g').reply(messages),
    ).resolves.toBe('Since Monday.');

    const [{ contents, config }] = generateContent.mock.calls[0] as [
      {
        contents: { role: string; parts: { text: string }[] }[];
        config: { systemInstruction: string };
      },
    ];
    expect(contents.map(({ role }) => role)).toEqual(['user', 'model', 'user']);
    expect(config.systemInstruction).toContain('Answer in Vietnamese');
  });

  it('sends OpenAI the whole exchange too, in one attempt', async () => {
    const { client, create } = openAiAnswering(' Since Monday. ');

    await expect(
      new OpenAiChatTutor(client, 'o').reply(messages),
    ).resolves.toBe('Since Monday.');

    expect(create).toHaveBeenCalledExactlyOnceWith(
      {
        model: 'o',
        instructions: expect.stringContaining('Answer in Vietnamese') as string,
        input: [
          { role: 'user', content: 'When do I use "since"?' },
          { role: 'assistant', content: 'With a point in time.' },
          { role: 'user', content: 'Ví dụ?' },
        ],
      },
      { timeout: 30_000, maxRetries: 0 },
    );
  });

  it('keeps the original error of a failed request', async () => {
    const outage = new Error('timed out');
    const create = vi.fn().mockRejectedValue(outage);

    await expect(
      new OpenAiChatTutor({ responses: { create } }, 'o').reply(messages),
    ).rejects.toMatchObject({
      message: 'OpenAI chat reply request failed: timed out',
      cause: outage,
    });
  });

  it('fails on an empty answer', async () => {
    const { client } = answering('');

    await expect(
      new GoogleChatTutor(client, 'g').reply(messages),
    ).rejects.toBeInstanceOf(ChatTutorError);
  });

  it('is canned without a model, and picked by the learner provider', async () => {
    const fake = createChatTutor({ LEARNER_PROVIDER: 'fake' });

    expect(fake).toBeInstanceOf(FakeChatTutor);
    await expect(fake.reply(messages)).resolves.toBe('Trả lời thử: Ví dụ?');
    expect(
      createChatTutor({ LEARNER_PROVIDER: 'google', GOOGLE_API_KEY: 'k' }),
    ).toBeInstanceOf(GoogleChatTutor);
    expect(
      createChatTutor({ LEARNER_PROVIDER: 'openai', OPENAI_API_KEY: 'k' }),
    ).toBeInstanceOf(OpenAiChatTutor);
  });
});
