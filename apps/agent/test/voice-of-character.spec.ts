import {
  type CharacterId,
  CHARACTERS,
  type LearnerBrief,
} from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import type { AgentConfig } from '../src/config/index.ts';
import { tutorInstructions } from '../src/tutor-instructions.ts';
import { ROLE_PLAY } from './support/lessons.ts';
import { voiceOfCharacter } from '../src/voice-of-character.ts';

const brief = (
  character?: CharacterId,
  lesson?: LearnerBrief['lesson'],
): LearnerBrief => ({
  version: 1,
  items: [],
  character,
  lesson,
});

const realtime = (provider: 'google' | 'openai'): AgentConfig =>
  ({
    agentMode: 'realtime',
    realtime: { provider, model: 'm', voice: 'configured' },
  }) as AgentConfig;

const pipeline = {
  agentMode: 'pipeline',
  stt: { provider: 'google', model: 's' },
  llm: { provider: 'google', model: 'l' },
  tts: { provider: 'google', model: 't', voice: 'configured' },
} as AgentConfig;

describe('voiceOfCharacter', () => {
  it('gives the character its voice, in both Agent Modes', () => {
    expect(voiceOfCharacter(realtime('google'), brief('kenji'))).toMatchObject({
      realtime: { voice: 'Puck' },
    });
    expect(voiceOfCharacter(realtime('openai'), brief('kenji'))).toMatchObject({
      realtime: { voice: 'cedar' },
    });
    expect(voiceOfCharacter(pipeline, brief('omar'))).toMatchObject({
      tts: { voice: 'Algieba' },
    });
  });

  it.each(['google', 'openai'] as const)(
    'gives every character a voice of its own on %s',
    (provider) => {
      const voices = CHARACTERS.map(({ id }) => {
        const config = voiceOfCharacter(realtime(provider), brief(id));
        return config.agentMode === 'realtime' &&
          config.realtime.provider !== 'fake'
          ? config.realtime.voice
          : undefined;
      });

      expect(new Set(voices).size).toBe(CHARACTERS.length);
    },
  );

  it('keeps the configured voice for Maya and without a choice', () => {
    const config = realtime('google');
    expect(voiceOfCharacter(config, null)).toBe(config);
    expect(voiceOfCharacter(config, brief())).toBe(config);
    expect(voiceOfCharacter(config, brief('maya', ROLE_PLAY))).toBe(config);
  });

  it('leaves the fake Provider, which has no voice, alone', () => {
    const config = {
      agentMode: 'realtime',
      realtime: { provider: 'fake', model: 'fake' },
    } as AgentConfig;
    expect(voiceOfCharacter(config, brief('kenji'))).toBe(config);
  });
});

describe("the tutor's name", () => {
  it('is the name of the character', () => {
    expect(tutorInstructions('after-speaking', brief('kenji'))).toContain(
      'You are Kenji, a friendly English tutor',
    );
    expect(tutorInstructions('after-speaking')).toContain(
      'You are Maya, a friendly English tutor',
    );
  });
});
