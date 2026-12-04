import { initializeLogger, type llm, voice } from '@livekit/agents';
import { ParticipantKind } from '@livekit/rtc-node';
import { vi } from 'vitest';
import { TutorAgent } from '../src/agent.ts';
import { createSessionOptions, loadAgentConfig } from '../src/config/index.ts';
import type { PanelRoom } from '../src/panel-tool.ts';

/** What the tools of `deleteNote` and `editNote` call on the User's browser. */
export type PerformRpc = NonNullable<
  PanelRoom['localParticipant']
>['performRpc'];

export const USER = { identity: 'user-1', kind: ParticipantKind.STANDARD };
export const OTHER_AGENT = {
  identity: 'agent-2',
  kind: ParticipantKind.AGENT,
};

/** A room with these participants, whose local participant makes the RPC calls. */
export function roomWith(
  participants: readonly { identity: string; kind: ParticipantKind }[],
  performRpc = vi.fn<PerformRpc>(() => Promise.resolve('ok')),
) {
  const room: PanelRoom = {
    remoteParticipants: new Map(participants.map((p) => [p.identity, p])),
    localParticipant: { performRpc },
  };
  return { room, performRpc };
}

/**
 * A tutor session with these tools, whose model answers each input as
 * scripted, in Pipeline mode with the fake Provider.
 */
export async function tutorSession(
  tools: llm.ToolContextLike,
  responses: voice.testing.FakeLLMResponse[],
): Promise<voice.AgentSession> {
  initializeLogger({ pretty: false, level: 'error' });
  const session = new voice.AgentSession({
    ...createSessionOptions(
      loadAgentConfig({
        AGENT_MODE: 'pipeline',
        STT_PROVIDER: 'fake',
        LLM_PROVIDER: 'fake',
        TTS_PROVIDER: 'fake',
      }),
    ),
    llm: new voice.testing.FakeLLM(responses),
  });
  await session.start({ agent: new TutorAgent(tools) });
  return session;
}
