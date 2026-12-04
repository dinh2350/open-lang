import assert from 'node:assert/strict';
import { initializeLogger, llm, voice } from '@livekit/agents';
import { ParticipantKind } from '@livekit/rtc-node';
import {
  type LearnerBrief,
  type Note,
  type PanelRequest,
  panelRequestSchema,
} from '@open-lang/shared';
import { afterEach } from 'vitest';
import { createBackendClient } from '../../src/backend-client.ts';
import {
  createSessionOptions,
  loadAgentConfig,
  noteOrderOf,
} from '../../src/config/index.ts';
import { startConversation } from '../../src/conversation-agent.ts';
import { createSaveNoteTool } from '../../src/note-tool.ts';
import { createSetPanelTool, type PanelRoom } from '../../src/panel-tool.ts';
import { firstAgentMessage } from '../agent-messages.ts';
import { startFakeBackend, TEST_AGENT_API_KEY } from '../fake-backend.ts';

const ROOM = 'live-tutor';
const NOTES_URL = `/api/agent/conversations/${ROOM}/notes`;

/** The Agent Mode and Provider a live check runs the tutor with. */
export interface LiveTarget {
  mode: 'realtime' | 'pipeline';
  provider: 'openai' | 'google';
}

/** A tutor started for one live check, with a fake backend to hear its notes. */
export interface LiveTutor {
  /** What the tutor said first. */
  opening: llm.ChatMessage;
  /** The language model that judges what the tutor says. */
  judge: llm.LLM;
  /**
   * One turn of the Conversation: the User types `userInput`, the tutor
   * answers. On Gemini Live the turn ends at a tool call and the reply that
   * follows is a speech of its own, after the run is over, so a turn that
   * made a call and has no message waits for that reply (at most
   * `REPLY_TIMEOUT_MILLISECONDS`):
   * the next turn would otherwise start over it, and the result of this one
   * would not show it. A check tells whether the tutor spoke with
   * `assistantMessages`.
   */
  say(userInput: string): Promise<voice.testing.RunResult>;
  /** What the tutor has said so far, in the order it was said, the opening included. */
  assistantMessages(): string[];
  /** The notes the tutor has saved so far, as the fake backend received them. */
  notes(): Note[];
  /** What the tutor has asked the User's browser to do with the side panel so far, oldest first. */
  panelRequests(): PanelRequest[];
}

/** How long a turn that made a tool call waits for the reply that follows it. */
const REPLY_TIMEOUT_MILLISECONDS = 20_000;
const REPLY_POLL_MILLISECONDS = 100;

/**
 * Waits until the tutor has said more than `spokenBefore` messages, or the
 * timeout is over, whichever comes first: a tutor that never speaks after its
 * call is a finding for the check, not an error of the wait.
 */
async function waitForReply(
  spoken: readonly string[],
  spokenBefore: number,
): Promise<void> {
  const deadline = Date.now() + REPLY_TIMEOUT_MILLISECONDS;
  while (spoken.length <= spokenBefore && Date.now() < deadline) {
    await new Promise((resolve) =>
      setTimeout(resolve, REPLY_POLL_MILLISECONDS),
    );
  }
}

/**
 * A room whose only participant is the User, and whose RPC calls the tutor's
 * `setPanel` makes are recorded instead of sent: there is no browser here.
 */
function recordingRoom(): { room: PanelRoom; requests: PanelRequest[] } {
  const requests: PanelRequest[] = [];
  const user = { identity: 'live-user', kind: ParticipantKind.STANDARD };
  const room: PanelRoom = {
    remoteParticipants: new Map([[user.identity, user]]),
    localParticipant: {
      performRpc: ({ payload }) => {
        requests.push(panelRequestSchema.parse(JSON.parse(payload)));
        return Promise.resolve('ok');
      },
    },
  };
  return { room, requests };
}

function agentEnvironment({ mode, provider }: LiveTarget): NodeJS.ProcessEnv {
  return mode === 'realtime'
    ? { ...process.env, AGENT_MODE: 'realtime', REALTIME_PROVIDER: provider }
    : {
        ...process.env,
        AGENT_MODE: 'pipeline',
        STT_PROVIDER: provider,
        LLM_PROVIDER: provider,
        TTS_PROVIDER: provider,
      };
}

/**
 * The judge is the Provider's default Pipeline language model, since a
 * realtime model can't judge.
 */
function judgeOf(provider: LiveTarget['provider']): llm.LLM {
  const { llm: judge } = createSessionOptions(
    loadAgentConfig({
      ...process.env,
      AGENT_MODE: 'pipeline',
      STT_PROVIDER: 'fake',
      LLM_PROVIDER: provider,
      LLM_MODEL: undefined,
      TTS_PROVIDER: 'fake',
    }),
  );
  assert(judge instanceof llm.LLM, 'Pipeline mode has a language model');
  return judge;
}

/**
 * Registers the cleanup of the tutors a describe block starts, and returns
 * the function that starts one: a fresh tutor in the given Agent Mode, with
 * the `saveNote` tool wired to a fake backend, that has said its opening
 * line. It knows what the User has already studied from the learner brief it
 * is given, if any, as a job passes it from the dispatch metadata. Without a
 * room, as LiveKit's testing docs do: the User types.
 */
export function liveTutor(
  target: LiveTarget,
): (brief?: LearnerBrief) => Promise<LiveTutor> {
  const cleanups: (() => Promise<void>)[] = [];
  afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
  });

  return async (brief) => {
    initializeLogger({ pretty: true, level: 'warn' });
    const config = loadAgentConfig(agentEnvironment(target));
    const session = new voice.AgentSession(createSessionOptions(config));
    const backend = await startFakeBackend();
    cleanups.push(async () => {
      await session.close();
      await backend.close();
    });

    const opening = firstAgentMessage(session);
    const spoken: string[] = [];
    session.on(
      voice.AgentSessionEventTypes.ConversationItemAdded,
      ({ item }) => {
        if (item.type === 'message' && item.role === 'assistant') {
          spoken.push(item.textContent ?? '');
        }
      },
    );
    const client = createBackendClient({
      backendUrl: backend.url,
      agentApiKey: TEST_AGENT_API_KEY,
      retryDelayMs: 1,
    });
    const panel = recordingRoom();
    await startConversation(session, {
      tools: [
        createSaveNoteTool({ backend: client, roomName: ROOM }),
        createSetPanelTool({ room: panel.room }),
      ],
      // As the job does: Gemini Live's tutor calls the tool before it speaks.
      noteOrder: noteOrderOf(config),
      brief,
    });

    return {
      opening: await opening,
      judge: judgeOf(target.provider),
      say: async (userInput) => {
        const spokenBefore = spoken.length;
        const turn = await session.run({ userInput }).wait();
        const made = (type: string) =>
          turn.events.some((event) => event.type === type);
        if (made('function_call') && !made('message')) {
          await waitForReply(spoken, spokenBefore);
        }
        return turn;
      },
      assistantMessages: () => [...spoken],
      notes: () =>
        backend.requests
          .filter(({ url }) => url === NOTES_URL)
          .map(({ body }) => body as Note),
      panelRequests: () => [...panel.requests],
    };
  };
}
