import { describe, expect, it, vi } from 'vitest';
import {
  buildWriterPrompt,
  createLessonWriter,
  FakeLessonWriter,
  GoogleLessonWriter,
  LessonWriterError,
  parseWrittenLesson,
} from '../src/learner/lesson-writer.js';

const lesson = {
  title: 'Xin nghỉ phép',
  goal: 'Xin nghỉ và bàn giao việc.',
  sentences: [
    { english: 'I need Friday off.', meaning: 'Mình cần nghỉ thứ Sáu.' },
    { english: 'Lan will cover for me.', meaning: 'Lan làm thay mình.' },
    { english: 'I will finish it today.', meaning: 'Hôm nay mình làm xong.' },
  ],
  tasks: ['Xin nghỉ một ngày', 'Nói ai làm thay'],
};

const input = {
  goal: 'xin nghỉ phép',
  weak: [{ english: 'deadline', meaning: 'hạn chót' }],
};

describe('The lesson writer', () => {
  it('asks for a lesson about the goal that reuses what the User forgets', () => {
    const { system, user } = buildWriterPrompt(input);

    expect(system).toContain('Answer with one JSON object');
    expect(user).toContain('xin nghỉ phép');
    expect(user).toContain('- deadline = hạn chót');
  });

  it("reads the model's lesson, in a code fence too", () => {
    const fenced = ['```json', JSON.stringify(lesson), '```'].join('\n');

    expect(parseWrittenLesson(fenced)).toEqual(lesson);
  });

  it.each([
    ['not JSON', 'sorry'],
    ['too short', JSON.stringify({ ...lesson, sentences: [] })],
    ['without tasks', JSON.stringify({ ...lesson, tasks: [] })],
  ])('refuses an answer that is %s', (_why, answer) => {
    expect(() => parseWrittenLesson(answer)).toThrow(LessonWriterError);
  });

  it('writes a canned lesson named after the goal without a model', async () => {
    const written = await new FakeLessonWriter().write(input);

    expect(written.title).toBe('Bài về xin nghỉ phép');
    expect(written.sentences).toHaveLength(3);
  });

  it('asks Gemini once, for JSON', async () => {
    const generateContent = vi
      .fn()
      .mockResolvedValue({ text: JSON.stringify(lesson) });
    const writer = new GoogleLessonWriter({ models: { generateContent } }, 'g');

    await expect(writer.write(input)).resolves.toEqual(lesson);
    expect(generateContent).toHaveBeenCalledOnce();
  });

  it('is picked by the learner provider', () => {
    const fake = createLessonWriter({ LEARNER_PROVIDER: 'fake' });
    const google = createLessonWriter({
      LEARNER_PROVIDER: 'google',
      GOOGLE_API_KEY: 'key',
    });

    expect(fake).toBeInstanceOf(FakeLessonWriter);
    expect(google).toBeInstanceOf(GoogleLessonWriter);
  });
});
