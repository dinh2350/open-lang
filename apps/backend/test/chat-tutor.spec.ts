import { describe, expect, it, vi } from 'vitest';
import {
  ChatTutorError,
  createChatTutor,
  FakeChatTutor,
  GoogleChatTutor,
} from '../src/learner/chat-tutor.js';

const answering = (text: string | undefined) => {
  const generateContent = vi.fn().mockResolvedValue({ text });
  return { client: { models: { generateContent } }, generateContent };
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
  });
});
