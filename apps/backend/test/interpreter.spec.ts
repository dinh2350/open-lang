import type { CreateAuthTokenParameters } from '@google/genai';
import { describe, expect, it } from 'vitest';
import {
  createInterpreter,
  GoogleInterpreter,
  interpreterInstruction,
  meetingKey,
} from '../src/meetings/interpreter.js';

const brief = { language: 'ja', context: 'Khách Nhật', terms: 'Linh' } as const;
const env = {
  MEETING_PROVIDER: 'google',
  MEETING_MODEL: undefined,
  MEETING_GOOGLE_API_KEY: undefined,
  GOOGLE_API_KEY: 'lessons',
} as const;

describe('GoogleInterpreter', () => {
  it('makes one single-use token for each way of the translation', async () => {
    const asked: CreateAuthTokenParameters[] = [];
    const interpreter = new GoogleInterpreter({
      authTokens: {
        create(params) {
          asked.push(params);
          return Promise.resolve({ name: `token-${String(asked.length)}` });
        },
      },
    });

    const access = await interpreter.access(brief);

    expect(access).toEqual({
      kind: 'google',
      model: 'gemini-4-live-translate',
      toThem: 'token-1',
      toMe: 'token-2',
    });
    expect(asked.map(({ config }) => config?.uses)).toEqual([1, 1]);
    expect(
      asked.map(
        ({ config }) =>
          config?.liveConnectConstraints?.config?.translationConfig,
      ),
    ).toEqual([
      { targetLanguageCode: 'ja', echoTargetLanguage: false },
      { targetLanguageCode: 'vi', echoTargetLanguage: false },
    ]);
  });

  it('makes one token to only listen, in whatever language is spoken', async () => {
    const asked: CreateAuthTokenParameters[] = [];
    const interpreter = new GoogleInterpreter({
      authTokens: {
        create(params) {
          asked.push(params);
          return Promise.resolve({ name: 'token' });
        },
      },
    });

    expect(await interpreter.listen()).toEqual({
      kind: 'transcribe',
      model: 'gemini-transcribe-live-1',
      token: 'token',
    });
    expect(asked).toHaveLength(1);
    expect(asked[0]?.config).toMatchObject({
      uses: 1,
      liveConnectConstraints: {
        model: 'gemini-transcribe-live-1',
        config: {
          responseModalities: ['TEXT'],
          inputAudioTranscription: { languageCodes: [] },
        },
      },
    });
  });

  it('fails when Google gives a token without a name', async () => {
    const interpreter = new GoogleInterpreter({
      authTokens: { create: () => Promise.resolve({}) },
    });

    await expect(interpreter.access(brief)).rejects.toThrow('without a name');
  });
});

describe('interpreterInstruction', () => {
  it('tells the context and the terms only when there are some', () => {
    expect(interpreterInstruction(brief, 'vi')).toMatch(
      /About the meeting: Khách Nhật\n.*terms to get right: Linh$/,
    );
    expect(
      interpreterInstruction({ language: 'en', context: '', terms: '' }, 'vi'),
    ).not.toMatch(/About the meeting|terms to get right/);
  });
});

describe('createInterpreter', () => {
  it.each(['off', 'fake', 'google'] as const)('makes the %s one', (kind) => {
    expect(createInterpreter({ ...env, MEETING_PROVIDER: kind }).kind).toBe(
      kind,
    );
  });

  it('prefers the key of its own over the one of the lessons', () => {
    expect(meetingKey(env)).toBe('lessons');
    expect(meetingKey({ ...env, MEETING_GOOGLE_API_KEY: 'paid' })).toBe('paid');
  });
});
