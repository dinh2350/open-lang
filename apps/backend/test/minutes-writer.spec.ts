import type { GenerateContentParameters } from '@google/genai';
import { describe, expect, it } from 'vitest';
import {
  createMinutesWriter,
  FakeMinutesWriter,
  GoogleMinutesWriter,
  type MeetingRecord,
  MinutesWriterError,
  parseMinutes,
  recordText,
} from '../src/meetings/minutes-writer.js';

const meeting: MeetingRecord = {
  title: 'Báo giá',
  language: 'en',
  context: 'Khách Mỹ',
  terms: '',
  notes: 'hỏi giá',
  heldAt: new Date('2027-01-01T02:00:00.000Z'),
  lines: [
    { id: 'a', speaker: 'me', original: 'Giá tăng 5%.', translated: 'Up 5%.' },
    { id: 'b', speaker: 'them', original: 'Too high.', translated: 'Cao quá.' },
  ],
};

/** A Gemini client that answers `text` and records what it was asked. */
function clientThatAnswers(text: string | undefined) {
  const asked: GenerateContentParameters[] = [];
  return {
    asked,
    models: {
      generateContent(params: GenerateContentParameters) {
        asked.push(params);
        return Promise.resolve({ text });
      },
    },
  };
}

describe('recordText', () => {
  it('numbers the lines and says who spoke, what they wrote and when', () => {
    const text = recordText(meeting);

    expect(text).toContain('1. Me: Giá tăng 5%. => Up 5%.');
    expect(text).toContain('2. Customer: Too high. => Cao quá.');
    expect(text).toContain("User's own notes: hỏi giá");
    expect(text).toContain('Terms: (none)');
    expect(text).toContain('2027-01-01T02:00:00.000Z');
  });
});

describe('parseMinutes', () => {
  it('ties each point to the line it names', () => {
    const minutes = parseMinutes(
      JSON.stringify({
        summary: 'Bàn giá.',
        keyPoints: [{ text: 'Khách chê cao.', line: 2 }],
        decisions: [],
        tasks: [
          { text: 'Gửi giá mới', owner: 'Bạn', due: ' ', line: 9 },
          { text: 'Xem lại', line: 'hai' },
        ],
        openQuestions: [{ text: 'Giá cuối?', line: null }],
        email: { subject: 'Price', body: 'Thank you.' },
      }),
      meeting.lines,
    );

    expect(minutes).toEqual({
      summary: 'Bàn giá.',
      keyPoints: [{ text: 'Khách chê cao.', lineId: 'b' }],
      decisions: [],
      tasks: [
        {
          id: 'task-1',
          text: 'Gửi giá mới',
          owner: 'Bạn',
          due: null,
          lineId: null,
        },
        { id: 'task-2', text: 'Xem lại', owner: null, due: null, lineId: null },
      ],
      openQuestions: [{ text: 'Giá cuối?', lineId: null }],
      email: { subject: 'Price', body: 'Thank you.' },
    });
  });

  it('does without an email and the lists the model left out', () => {
    expect(parseMinutes('```json\n{"summary":"Chào hỏi."}\n```', [])).toEqual({
      summary: 'Chào hỏi.',
      keyPoints: [],
      decisions: [],
      tasks: [],
      openQuestions: [],
      email: null,
    });
  });

  it.each(['not json', '{"summary":""}'])('refuses %s', (text) => {
    expect(() => parseMinutes(text, [])).toThrow(MinutesWriterError);
  });
});

describe('GoogleMinutesWriter', () => {
  it('asks for JSON with the record', async () => {
    const client = clientThatAnswers('{"summary":"Bàn giá."}');

    const minutes = await new GoogleMinutesWriter(client, 'm').write(meeting);

    expect(minutes.summary).toBe('Bàn giá.');
    expect(client.asked[0]).toMatchObject({
      model: 'm',
      contents: recordText(meeting),
      config: { responseMimeType: 'application/json' },
    });
  });

  it('answers a question in plain text', async () => {
    const client = clientThatAnswers(' Tăng 5%. ');

    const answer = await new GoogleMinutesWriter(client, 'm').answer(
      meeting,
      'Giá?',
    );

    expect(answer).toBe('Tăng 5%.');
    expect(client.asked[0]?.contents).toContain('Question: Giá?');
    expect(client.asked[0]?.config?.responseMimeType).toBeUndefined();
  });

  it('fails when the model answers nothing', async () => {
    const writer = new GoogleMinutesWriter(clientThatAnswers(undefined), 'm');

    await expect(writer.write(meeting)).rejects.toThrow(MinutesWriterError);
  });
});

describe('createMinutesWriter', () => {
  it('asks a real model only for google', () => {
    const env = {
      MEETING_MODEL: undefined,
      MEETING_GOOGLE_API_KEY: 'k',
      GOOGLE_API_KEY: undefined,
    };

    expect(
      createMinutesWriter({ ...env, MEETING_PROVIDER: 'google' }),
    ).toBeInstanceOf(GoogleMinutesWriter);
    expect(
      createMinutesWriter({ ...env, MEETING_PROVIDER: 'fake' }),
    ).toBeInstanceOf(FakeMinutesWriter);
  });
});
