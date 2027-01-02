import { JobContext, voice } from '@livekit/agents';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import conversationAgent from '../src/conversation-agent.ts';
import { GOODBYE_INSTRUCTIONS } from '../src/talk-time.ts';
import {
  type FakeBackend,
  startFakeBackend,
  TEST_AGENT_API_KEY,
} from './fake-backend.ts';
import { dispatchToRoom } from './fake-job.ts';

describe('A Conversation with a limit on its time', () => {
  let backend: FakeBackend;

  beforeAll(async () => {
    backend = await startFakeBackend();
  });

  afterAll(async () => {
    await backend.close();
  });

  beforeEach(() => {
    vi.stubEnv('AGENT_MODE', 'realtime');
    vi.stubEnv('REALTIME_PROVIDER', 'fake');
    vi.stubEnv('BACKEND_URL', backend.url);
    vi.stubEnv('AGENT_API_KEY', TEST_AGENT_API_KEY);
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function startWith(talkSeconds?: number) {
    const says = vi.spyOn(voice.AgentSession.prototype, 'generateReply');
    const deletesRoom = vi
      .spyOn(JobContext.prototype, 'deleteRoom')
      .mockResolvedValue();
    const job = await dispatchToRoom(
      conversationAgent,
      'conversation-limited',
      JSON.stringify({ version: 1, items: [], talkSeconds }),
    );
    const goodbyes = () =>
      says.mock.calls.filter(
        ([options]) => options?.instructions === GOODBYE_INSTRUCTIONS,
      );
    return { job, goodbyes, deletesRoom };
  }

  it('says goodbye 20 seconds before the end, then closes the room and ends the job', async () => {
    const { job, goodbyes, deletesRoom } = await startWith(120);

    await vi.advanceTimersByTimeAsync(98_000);
    expect(goodbyes()).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(3_000);
    expect(goodbyes()).toHaveLength(1);
    expect(deletesRoom).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(20_000);
    expect(deletesRoom).toHaveBeenCalledTimes(1);
    expect(job.shutdownReasons()).toContain('talk time used up');
    await job.end();
  });

  it('is left alone when the User ends it first', async () => {
    const { job, goodbyes, deletesRoom } = await startWith(120);

    await job.end();
    await vi.advanceTimersByTimeAsync(130_000);

    expect(goodbyes()).toHaveLength(0);
    expect(deletesRoom).not.toHaveBeenCalled();
  });

  it('ends on time even when the tutor cannot say goodbye', async () => {
    const { job, deletesRoom } = await startWith(60);
    vi.spyOn(voice.AgentSession.prototype, 'generateReply').mockImplementation(
      () => {
        throw new Error('The model is gone');
      },
    );

    await vi.advanceTimersByTimeAsync(61_000);

    expect(deletesRoom).toHaveBeenCalledTimes(1);
    await job.end();
  });

  it('never ends without a limit', async () => {
    const { job, goodbyes, deletesRoom } = await startWith();

    await vi.advanceTimersByTimeAsync(3_600_000);

    expect(goodbyes()).toHaveLength(0);
    expect(deletesRoom).not.toHaveBeenCalled();
    await job.end();
  });
});
