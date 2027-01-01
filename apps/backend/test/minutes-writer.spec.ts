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
    {
      id: 'a',
      speaker: 'me',
      original: 'Giá tăng 5%.',
      translated: 'Up 5%.',
      startedAt: new Date('2027-01-01T02:00:05.000Z'),
    },
    {
      id: 'b',
      speaker: 'them',
      original: 'Too high.',
      translated: 'Cao quá.',
      startedAt: new Date('2027-01-01T03:01:07.000Z'),
    },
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

    expect(text).toContain('1. [09:00:05] Me: Giá tăng 5%. => Up 5%.');
    expect(text).toContain('2. [10:01:07] Customer: Too high. => Cao quá.');
    expect(text).toContain("User's own notes: hỏi giá");
    expect(text).toContain('Terms: (none)');
    expect(text).toContain('2027-01-01T02:00:00.000Z');
  });
});

describe('recordText of a Meeting heard by one microphone', () => {
  it('says only what was said and when', () => {
    const text = recordText({
      ...meeting,
      title: '',
      language: null,
      lines: meeting.lines.map((line) => ({
        ...line,
        speaker: null,
        translated: '',
      })),
    });

    expect(text).toContain('1. [09:00:05] Giá tăng 5%.');
    expect(text).toContain('Title: (none)');
    expect(text).toContain("Customer's language: (none)");
  });
});

describe('parseMinutes', () => {
  it('ties each point to the lines it names, and to who wrote it', () => {
    const written = parseMinutes(
      JSON.stringify({
        title: 'Giá tháng 3',
        summary: 'Bàn giá.',
        sections: [
          {
            heading: 'Giá',
            points: [
              { text: 'Khách chê cao.', mine: true, lines: [2, 9, 2] },
              { text: 'Khách chê giá 50.000 đô la là cao', mine: true },
              { text: 'Muốn giảm.' },
            ],
          },
          { heading: 'Trống', points: [] },
        ],
        tasks: [
          { text: 'Gửi giá mới', owner: 'Nam', due: ' ', lines: [1] },
          { text: 'Xem lại', lines: 'hai' },
        ],
        email: { subject: 'Price', body: 'Thank you.' },
      }),
      meeting.lines,
      'hỏi giá\nkhach che cao',
    );

    expect(written).toEqual({
      title: 'Giá tháng 3',
      minutes: {
        summary: 'Bàn giá.',
        sections: [
          {
            heading: 'Giá',
            points: [
              { text: 'Khách chê cao.', isMine: true, lineIds: ['b'] },
              // More than the User wrote, so not theirs.
              {
                text: 'Khách chê giá 50.000 đô la là cao',
                isMine: false,
                lineIds: [],
              },
              { text: 'Muốn giảm.', isMine: false, lineIds: [] },
            ],
          },
        ],
        tasks: [
          {
            id: 'task-1',
            text: 'Gửi giá mới',
            isMine: false,
            lineIds: ['a'],
            owner: 'Nam',
            due: null,
          },
          {
            id: 'task-2',
            text: 'Xem lại',
            isMine: false,
            lineIds: [],
            owner: null,
            due: null,
          },
        ],
        email: { subject: 'Price', body: 'Thank you.' },
      },
    });
  });

  it('does without the parts the model left out', () => {
    expect(
      parseMinutes('```json\n{"summary":"Chào hỏi."}\n```', [], ''),
    ).toEqual({
      title: '',
      minutes: { summary: 'Chào hỏi.', sections: [], tasks: [], email: null },
    });
  });

  it.each(['not json', '{"summary":""}'])('refuses %s', (text) => {
    expect(() => parseMinutes(text, [], '')).toThrow(MinutesWriterError);
  });
});

describe('GoogleMinutesWriter', () => {
  it('asks for JSON with the record', async () => {
    const client = clientThatAnswers('{"summary":"Bàn giá."}');

    const { minutes } = await new GoogleMinutesWriter(client, 'm').write(
      meeting,
    );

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
