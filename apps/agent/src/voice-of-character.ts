import type { LearnerBrief } from '@open-lang/shared';
import type {
  AgentConfig,
  SpeakingModelConfig,
} from './config/agent-config.ts';
import { CHARACTER_VOICE } from './config/models.ts';

/**
 * The configuration a Conversation speaks with: the voice of the character
 * the User chose, or the configuration as it is for the default character.
 */
export function voiceOfCharacter(
  config: AgentConfig,
  brief: LearnerBrief | null,
): AgentConfig {
  const character = brief?.character ?? 'maya';
  if (character === 'maya') return config;
  const voices = CHARACTER_VOICE[character];
  // The fake Provider says nothing, so it has no voice to change.
  const speaking = (model: SpeakingModelConfig): SpeakingModelConfig =>
    model.provider === 'fake'
      ? model
      : { ...model, voice: voices[model.provider] };
  if (config.agentMode === 'realtime') {
    const realtime = speaking(config.realtime);
    return realtime === config.realtime ? config : { ...config, realtime };
  }
  return { ...config, tts: speaking(config.tts) };
}
