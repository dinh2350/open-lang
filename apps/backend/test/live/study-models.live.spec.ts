// Live tier (`pnpm test:live`): talks to the real OpenAI and Google APIs and
// costs money. Each block is skipped when its key is absent from the
// environment and from apps/backend/.env.
import { describe, expect, it } from 'vitest';
import { createChatTutor } from '../../src/learner/chat-tutor.js';
import { createLessonWriter } from '../../src/learner/lesson-writer.js';
import { createTranslator } from '../../src/learner/translator.js';

const providers = [
  { provider: 'openai', keyName: 'OPENAI_API_KEY' },
  { provider: 'google', keyName: 'GOOGLE_API_KEY' },
] as const;

// Letters that Vietnamese has and English does not.
const VIETNAMESE = /[ăâđêôơưạảấầậếềệốồộớờợứừự]/i;

describe.each(providers)('The $provider study models (live)', (target) => {
  const hasNoKey = !process.env[target.keyName];
  const env = {
    // The Provider's default model: one LEARNER_MODEL cannot suit both.
    LEARNER_MODEL: undefined,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
    LEARNER_PROVIDER: target.provider,
  };

  it.skipIf(hasNoKey)('answers a question in Vietnamese', async () => {
    const reply = await createChatTutor(env).reply([
      { role: 'user', text: 'Khi nào dùng "since", khi nào dùng "for"?' },
    ]);

    expect(reply).toMatch(VIETNAMESE);
    expect(reply).toContain('since');
  });

  it.skipIf(hasNoKey)('translates a line into Vietnamese', async () => {
    const translation = await createTranslator(env).translate(
      'Could we move the meeting to Friday?',
    );

    expect(translation).toMatch(VIETNAMESE);
  });

  it.skipIf(hasNoKey)('writes a lesson in the shape the app uses', async () => {
    const lesson = await createLessonWriter(env).write({
      goal: 'xin nghỉ phép',
      weak: [{ english: 'deadline', meaning: 'hạn chót' }],
    });

    expect(lesson.sentences.length).toBeGreaterThanOrEqual(3);
    expect(lesson.title).toMatch(VIETNAMESE);
  });
});
