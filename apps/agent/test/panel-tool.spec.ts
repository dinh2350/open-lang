import { initializeLogger, voice } from '@livekit/agents';
import { ParticipantKind } from '@livekit/rtc-node';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TutorAgent } from '../src/agent.ts';
import { createSessionOptions, loadAgentConfig } from '../src/config/index.ts';
import { createSetPanelTool, type PanelRoom } from '../src/panel-tool.ts';

const pipelineWithFakes = {
  AGENT_MODE: 'pipeline',
  STT_PROVIDER: 'fake',
  LLM_PROVIDER: 'fake',
  TTS_PROVIDER: 'fake',
};

type PerformRpc = NonNullable<PanelRoom['localParticipant']>['performRpc'];

const USER = { identity: 'user-1', kind: ParticipantKind.STANDARD };
const OTHER_AGENT = { identity: 'agent-2', kind: ParticipantKind.AGENT };

/** A room with these participants, whose local participant makes the RPC calls. */
function roomWith(
  participants: readonly { identity: string; kind: ParticipantKind }[],
  performRpc = vi.fn<PerformRpc>(() => Promise.resolve('ok')),
) {
  const room: PanelRoom = {
    remoteParticipants: new Map(participants.map((p) => [p.identity, p])),
    localParticipant: { performRpc },
  };
  return { room, performRpc };
}

describe('The setPanel tool, called by the model', () => {
  let session: voice.AgentSession | undefined;

  afterEach(async () => {
    await session?.close();
    session = undefined;
  });

  /** A tutor session whose model answers `input` with a call of setPanel. */
  async function tutorAsking(
    room: PanelRoom,
    args: Record<string, unknown>,
  ): Promise<voice.testing.RunResult> {
    initializeLogger({ pretty: false, level: 'error' });
    session = new voice.AgentSession({
      ...createSessionOptions(loadAgentConfig(pipelineWithFakes)),
      llm: new voice.testing.FakeLLM([
        {
          input: 'Mình nghe không rõ.',
          toolCalls: [{ name: 'setPanel', args }],
        },
      ]),
    });
    await session.start({
      agent: new TutorAgent([createSetPanelTool({ room })]),
    });
    return session.run({ userInput: 'Mình nghe không rõ.' }).wait();
  }

  it.each(['transcript', 'notes', 'closed'])(
    "asks the User's browser to show the panel the model names: %s",
    async (panel) => {
      const { room, performRpc } = roomWith([USER]);

      const result = await tutorAsking(room, { panel });

      result.expect.containsFunctionCall({ name: 'setPanel', args: { panel } });
      result.expect.containsFunctionCallOutput({ isError: false });
      expect(performRpc).toHaveBeenCalledExactlyOnceWith({
        destinationIdentity: 'user-1',
        method: 'setPanel',
        payload: JSON.stringify({ panel }),
        responseTimeout: 5000,
      });
    },
  );

  it('calls the User, not the Agent', async () => {
    const { room, performRpc } = roomWith([OTHER_AGENT, USER]);

    await tutorAsking(room, { panel: 'transcript' });

    expect(performRpc).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ destinationIdentity: 'user-1' }),
    );
  });

  it('goes on silently when the browser does not answer', async () => {
    const performRpc = vi.fn<PerformRpc>(() =>
      Promise.reject(new Error('Response timeout')),
    );
    const { room } = roomWith([USER], performRpc);

    const result = await tutorAsking(room, { panel: 'transcript' });

    expect(performRpc).toHaveBeenCalledOnce();
    result.expect.containsFunctionCallOutput({ isError: false });
  });

  it('goes on silently when the User is not in the room', async () => {
    const { room, performRpc } = roomWith([OTHER_AGENT]);

    const result = await tutorAsking(room, { panel: 'transcript' });

    expect(performRpc).not.toHaveBeenCalled();
    result.expect.containsFunctionCallOutput({ isError: false });
  });

  it('goes on silently when the Agent has not joined the room', async () => {
    const room: PanelRoom = {
      remoteParticipants: new Map([[USER.identity, USER]]),
    };

    const result = await tutorAsking(room, { panel: 'notes' });

    expect(() =>
      result.expect.containsFunctionCallOutput({ isError: false }),
    ).not.toThrow();
  });

  it('refuses a panel it does not know, without calling the browser', async () => {
    const { room, performRpc } = roomWith([USER]);

    const result = await tutorAsking(room, { panel: 'sidebar' });

    result.expect.containsFunctionCallOutput({ isError: true });
    expect(performRpc).not.toHaveBeenCalled();
  });
});
