import { type LearnerBrief, lessonById } from '@open-lang/shared';
import type {
  AgentConfig,
  SpeakingModelConfig,
} from './config/agent-config.ts';
import { MAN_VOICE } from './config/models.ts';

function asMan(model: SpeakingModelConfig): SpeakingModelConfig {
  // The fake Provider says nothing, so it has no voice to change.
  return model.provider === 'fake'
    ? model
    : { ...model, voice: MAN_VOICE[model.provider] };
}

/**
 * The configuration a Conversation speaks with: a man's voice when its lesson
 * is a man's part, and otherwise the configuration as it is. The lesson comes
 * from the catalog; the job's metadata only names it.
 */
export function voiceOfLesson(
  config: AgentConfig,
  brief: LearnerBrief | null,
): AgentConfig {
  if (lessonById(brief?.lessonId)?.role?.voice !== 'man') return config;
  if (config.agentMode === 'realtime') {
    const realtime = asMan(config.realtime);
    return realtime === config.realtime ? config : { ...config, realtime };
  }
  return { ...config, tts: asMan(config.tts) };
}
