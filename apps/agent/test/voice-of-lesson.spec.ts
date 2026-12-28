import type { LearnerBrief } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import type { AgentConfig } from '../src/config/index.ts';
import { voiceOfLesson } from '../src/voice-of-lesson.ts';

const brief = (lessonId?: string): LearnerBrief => ({
  version: 1,
  items: [],
  lessonId,
});

const realtime = (provider: 'google' | 'openai'): AgentConfig =>
  ({
    agentMode: 'realtime',
    realtime: { provider, model: 'm', voice: 'chosen' },
  }) as AgentConfig;

const pipeline = {
  agentMode: 'pipeline',
  stt: { provider: 'google', model: 's' },
  llm: { provider: 'google', model: 'l' },
  tts: { provider: 'google', model: 't', voice: 'chosen' },
} as AgentConfig;

describe('voiceOfLesson', () => {
  it('gives a male role a male voice', () => {
    expect(
      voiceOfLesson(realtime('google'), brief('role-coffee')),
    ).toMatchObject({ realtime: { voice: 'Puck' } });
    expect(
      voiceOfLesson(realtime('openai'), brief('role-client-call')),
    ).toMatchObject({ realtime: { voice: 'cedar' } });
    expect(voiceOfLesson(pipeline, brief('role-coffee'))).toMatchObject({
      tts: { voice: 'Puck' },
    });
  });

  it('keeps the chosen voice for every other Conversation', () => {
    const config = realtime('google');
    expect(voiceOfLesson(config, null)).toBe(config);
    expect(voiceOfLesson(config, brief())).toBe(config);
    expect(voiceOfLesson(config, brief('role-standup'))).toBe(config);
  });

  it('leaves the fake Provider, which has no voice, alone', () => {
    const config = {
      agentMode: 'realtime',
      realtime: { provider: 'fake', model: 'fake' },
    } as AgentConfig;
    expect(voiceOfLesson(config, brief('role-coffee'))).toBe(config);
  });
});
