import { describe, expect, it } from 'vitest';
import {
  createMeetingRequestSchema,
  MEETING_LANGUAGES,
  MEETING_LIMITS,
  meetingLanguage,
  saveLinesRequestSchema,
} from '../src/index.ts';

const line = {
  id: '0197a3c8-7c1e-7d4e-8a55-0d6f0f3c9b11',
  speaker: 'me',
  original: 'Chào anh.',
  translated: 'Hello.',
  startedAt: '2027-01-01T02:00:00.000Z',
};

describe('The Meeting contracts', () => {
  it('gives each language a name and a way to ask for consent', () => {
    for (const { code, name, consent } of MEETING_LANGUAGES) {
      expect(meetingLanguage(code).name).toBe(name);
      expect(consent).toContain(code === 'zh-Hans' ? '谷歌' : 'Google');
    }
  });

  it('prepares a Meeting to take notes of from nothing', () => {
    expect(createMeetingRequestSchema.parse({})).toEqual({
      kind: 'notes',
      title: '',
      language: null,
      context: '',
      terms: '',
    });
  });

  it('refuses a talk to interpret into no language, or one it does not know', () => {
    for (const request of [
      { kind: 'interpret' },
      { kind: 'interpret', language: 'vi' },
    ]) {
      expect(createMeetingRequestSchema.safeParse(request).success).toBe(false);
    }
  });

  it('takes a line of which nobody knows who said it', () => {
    const heard = { ...line, speaker: null, translated: '' };

    expect(saveLinesRequestSchema.parse({ lines: [heard] }).lines).toEqual([
      heard,
    ]);
  });

  it('saves from one line up to the limit at once', () => {
    const accepts = (count: number) =>
      saveLinesRequestSchema.safeParse({
        lines: Array.from({ length: count }, () => line),
      }).success;

    expect(accepts(0)).toBe(false);
    expect(accepts(MEETING_LIMITS.linesAtOnce)).toBe(true);
    expect(accepts(MEETING_LIMITS.linesAtOnce + 1)).toBe(false);
  });
});
