import type { InterpreterAccess } from '@open-lang/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type Hearing,
  Interpreter,
  type InterpreterStatus,
} from '@/meetings/interpreter';
import { MicLevel } from '@/meetings/mic-level';
import { Transcript } from '@/meetings/transcript';
import { browserHasAudio, spokenPcm } from './fake-audio';
import { liveApi, type LiveSocket } from './fake-live-api';

/** The sessions of the latest connection. */
function sessionsOf(sockets: readonly LiveSocket[]) {
  const toMe = sockets.at(-2);
  const toThem = sockets.at(-1);
  if (toMe === undefined || toThem === undefined) {
    throw new Error('The page opened no pair of sessions.');
  }
  return { toMe, toThem };
}

async function startInterpreter(
  requestAccess: () => Promise<InterpreterAccess> = () =>
    Promise.resolve({
      kind: 'google',
      model: 'translate',
      toMe: 'token me',
      toThem: 'token-them',
    }),
  hearing: Hearing = 'both',
) {
  const statuses: InterpreterStatus[] = [];
  const transcript = new Transcript();
  const level = new MicLevel();
  const interpreter = new Interpreter({
    transcript,
    language: 'en',
    hearing,
    isVoiceOn: true,
    level,
    requestAccess,
    onStatus: (status) => statuses.push(status),
  });
  await interpreter.start();
  const said = () =>
    transcript
      .current()
      .map(({ speaker, original, translated }) => [
        speaker,
        original,
        translated,
      ]);
  return { interpreter, statuses, said, level };
}

/** How many seconds of sound the page sent in its last message. */
function secondsSentLast({ received }: LiveSocket): number {
  const { realtimeInput } = received.at(-1) as {
    realtimeInput: { audio: { data: string } };
  };
  return Buffer.from(realtimeInput.audio.data, 'base64').length / 32_000;
}

describe('Interpreter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens a session each way and lets both hear the microphone', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);

    audio.hear();

    expect(statuses).toEqual(['connecting', 'live']);
    expect([toMe.token, toThem.token]).toEqual(['token me', 'token-them']);
    for (const { received } of [toMe, toThem]) {
      expect(received[0]).toEqual({ setup: { model: 'models/translate' } });
      expect(received[1]).toMatchObject({
        realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000' } },
      });
    }
  });

  it('gives Vietnamese to the Member and the rest to the customer, once each', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { said } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);

    for (const session of [toMe, toThem]) session.hears('Giá tăng.', 'vi');
    toThem.translates('The price is up.', 'en');
    for (const session of [toMe, toThem]) session.hears('Too high.', 'en-US');
    toMe.translates('Cao quá.', 'vi');

    expect(said()).toEqual([
      ['me', 'Giá tăng.', 'The price is up.'],
      ['them', 'Too high.', 'Cao quá.'],
    ]);
  });

  it('drops words and voice in a language the session does not translate into', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { said } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);
    toMe.hears('Too high. Could you do 3%?', 'en');
    toMe.translates('Cao quá.', 'vi');
    toMe.speaks(spokenPcm(0.25, 0.5));

    // Gemini labels every translation with the language asked for, even the
    // ones in another: these labels are what it really sends.
    for (const session of [toMe, toThem]) session.hears('Dạ', 'vi');
    toMe.translates(' Giảm còn 3% được không?', 'vi');
    toMe.translates(' Yes,', 'vi');
    toMe.speaks(spokenPcm(0.25, 0.5));
    toThem.translates('Yes.', 'en');

    expect(said()).toEqual([
      [
        'them',
        'Too high. Could you do 3%?',
        'Cao quá. Giảm còn 3% được không?',
      ],
      ['me', 'Dạ', 'Yes.'],
    ]);
    expect(audio.played).toHaveLength(1);

    for (const session of [toMe, toThem]) session.hears(' được.', 'vi');
    for (const session of [toMe, toThem]) session.hears('Great.', 'en');
    toThem.translates(' I will.', 'en');
    toThem.translates(' Tốt lắm.', 'en');

    expect(said().slice(1)).toEqual([
      ['me', 'Dạ được.', 'Yes. I will.'],
      ['them', 'Great.', ''],
    ]);
  });

  it('knows Vietnamese by its letters when Gemini labels it as English', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { said } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);

    toMe.hears('Chào anh', 'en');
    toThem.hears('Chào anh', 'vi');
    toMe.translates('Chào anh', 'vi');
    toThem.translates('Hello,', 'en');
    for (const session of [toMe, toThem]) session.hears('At the café?', 'en');

    expect(said()).toEqual([
      ['me', 'Chào anh', 'Hello,'],
      ['them', 'At the café?', ''],
    ]);
  });

  it('shows how loud the microphone is, and silence once it is closed', async () => {
    const audio = browserHasAudio();
    liveApi();
    const { interpreter, level } = await startInterpreter();

    audio.hear();
    expect(level.current().at(-1)).toBeGreaterThan(0.5);

    interpreter.stop();
    expect(Math.max(...level.current())).toBe(0);
  });

  it('keeps a translation that comes before the words it translates', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { said } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);
    for (const session of [toMe, toThem]) session.hears('Giá tăng.', 'vi');
    await vi.advanceTimersByTimeAsync(3000);

    toMe.translates(' Cảm ơn', 'vi');
    toMe.speaks(spokenPcm(0.25, 0.5));
    expect(audio.played).toHaveLength(0);
    for (const session of [toMe, toThem]) session.hears('Thanks.', 'en');
    toMe.translates(' anh.', 'vi');

    expect(said().at(-1)).toEqual(['them', 'Thanks.', 'Cảm ơn anh.']);
    expect(audio.played).toHaveLength(1);
  });

  it('forgets such a translation when nobody says the words', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { said } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);
    for (const session of [toMe, toThem]) session.hears('Chào anh.', 'vi');

    toMe.translates('Cảm ơn.', 'vi');
    await vi.advanceTimersByTimeAsync(3000);
    for (const session of [toMe, toThem]) session.hears('Hello.', 'en');

    expect(said().at(-1)).toEqual(['them', 'Hello.', '']);
  });

  it('ignores a message it cannot read', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { said, statuses } = await startInterpreter();

    sessionsOf(sockets).toMe.say({ serverContent: { modelTurn: 'odd' } });

    expect(said()).toEqual([]);
    expect(statuses.at(-1)).toBe('live');
  });

  it('reconnects with new tokens when a session is lost', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses } = await startInterpreter();
    const first = sessionsOf(sockets);

    first.toMe.drop();
    first.toThem.say({ goAway: { timeLeft: '10s' } });
    await vi.advanceTimersByTimeAsync(500);

    expect(statuses).toEqual(['connecting', 'live', 'reconnecting', 'live']);
    expect(first.toThem.isClosed).toBe(true);
    expect(sockets).toHaveLength(4);
    audio.hear();
    expect(sessionsOf(sockets).toMe.received).toHaveLength(2);
    expect(audio.openMicrophones()).toBe(1);
  });

  it('gives up after three tries and closes the microphone', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses } = await startInterpreter();
    const refusing = liveApi({ accepts: false });

    sessionsOf(sockets).toMe.drop();
    await vi.advanceTimersByTimeAsync(7500);

    expect(refusing).toHaveLength(6);
    expect(statuses.at(-1)).toBe('failed');
    expect(audio.openMicrophones()).toBe(0);
    expect(audio.closed).toBe(1);
  });

  it('fails when a session never gets ready', async () => {
    browserHasAudio();
    vi.stubGlobal(
      'WebSocket',
      class {
        readonly close = vi.fn();
      },
    );

    const started = startInterpreter();
    await vi.advanceTimersByTimeAsync(15_000);

    expect((await started).statuses.at(-1)).toBe('failed');
  });

  it('says so when the microphone is refused, and opens no session', async () => {
    browserHasAudio({ isMicRefused: true });
    const sockets = liveApi();

    const { statuses } = await startInterpreter();

    expect(statuses).toEqual(['connecting', 'no-microphone']);
    expect(sockets).toEqual([]);
  });

  it('closes the microphone at once, and the sessions after the last words', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { interpreter, said, statuses } = await startInterpreter();
    const { toMe } = sessionsOf(sockets);
    toMe.hears('Bye.', 'en');

    const finished = interpreter.finish();
    expect(audio.openMicrophones()).toBe(0);
    expect(secondsSentLast(toMe)).toBe(3);
    toMe.translates('Tạm biệt.', 'vi');
    // Losing a session now is no reason to reconnect.
    toMe.drop();
    await vi.advanceTimersByTimeAsync(2500);
    await finished;

    expect(said()).toEqual([['them', 'Bye.', 'Tạm biệt.']]);
    expect(sockets.every(({ isClosed }) => isClosed)).toBe(true);
    expect(statuses).toEqual(['connecting', 'live']);
  });

  it('opens nothing when it is stopped before the tokens come', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const requestAccess = async (): Promise<InterpreterAccess> => {
      await Promise.resolve();
      return { kind: 'google', model: 'm', toMe: 'a', toThem: 'b' };
    };
    const interpreter = new Interpreter({
      transcript: new Transcript(),
      language: 'en',
      hearing: 'both',
      isVoiceOn: false,
      level: new MicLevel(),
      requestAccess,
      onStatus: vi.fn(),
    });

    const started = interpreter.start();
    interpreter.stop();
    await started;

    expect(audio.openMicrophones()).toBe(0);
    expect(sockets).toEqual([]);
  });

  it('says a few canned lines without a microphone when it is the fake one', async () => {
    const audio = browserHasAudio();

    const { said, interpreter } = await startInterpreter(() =>
      Promise.resolve({ kind: 'fake' }),
    );
    await vi.advanceTimersByTimeAsync(2000);
    interpreter.stop();

    expect(said()).toHaveLength(3);
    expect(audio.openMicrophones()).toBe(0);
  });

  it('still tells the sides apart once it no longer listens to both', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { interpreter, said } = await startInterpreter();
    const { toMe, toThem } = sessionsOf(sockets);

    interpreter.hear('nobody');
    for (const session of [toMe, toThem]) session.hears('Thứ tư.', 'vi');
    toThem.translates('Wednesday.', 'en');

    expect(said()).toEqual([['me', 'Thứ tư.', 'Wednesday.']]);
  });

  describe('taking turns', () => {
    const takeTurns = (hearing: Hearing = 'me') =>
      startInterpreter(undefined, hearing);

    it('lets only the session of whose turn it is hear them', async () => {
      const audio = browserHasAudio();
      const sockets = liveApi();
      const { interpreter } = await takeTurns();
      const { toMe, toThem } = sessionsOf(sockets);

      audio.hear();
      expect([toMe.received.length, toThem.received.length]).toEqual([1, 2]);

      interpreter.hear('them');
      expect(secondsSentLast(toThem)).toBe(3);
      audio.hear();
      expect([toMe.received.length, toThem.received.length]).toEqual([2, 3]);

      interpreter.hear('nobody');
      audio.hear();
      expect([toMe.received.length, toThem.received.length]).toEqual([3, 3]);
    });

    it('goes by whose turn it is, whatever language Gemini hears', async () => {
      browserHasAudio();
      const sockets = liveApi();
      const { said } = await takeTurns('me');
      const { toThem } = sessionsOf(sockets);

      toThem.hears('OK John', 'en');
      toThem.translates('Okay, John', 'en');

      expect(said()).toEqual([['me', 'OK John', 'Okay, John']]);
    });

    it('speaks the translation once the turn is over', async () => {
      const audio = browserHasAudio();
      const sockets = liveApi();
      const { interpreter } = await takeTurns('me');
      const { toThem } = sessionsOf(sockets);

      toThem.speaks(spokenPcm(0.25, 0.5));
      toThem.speaks(spokenPcm(0.25, 0.5));
      expect(audio.played).toEqual([]);

      interpreter.hear('nobody');
      expect(audio.played).toEqual([0, 0.25]);
      toThem.speaks(spokenPcm(0.25, 0.5));
      expect(audio.played).toEqual([0, 0.25, 0.5]);
    });

    it('falls silent when the other side begins, and shows what is left', async () => {
      const audio = browserHasAudio();
      const sockets = liveApi();
      const { interpreter, said } = await takeTurns('me');
      const { toThem } = sessionsOf(sockets);
      toThem.hears('Giá tăng.', 'vi');
      toThem.speaks(spokenPcm(0.25, 0.5));
      interpreter.hear('nobody');

      interpreter.hear('them');
      toThem.speaks(spokenPcm(0.25, 0.5));
      toThem.translates('The price is up.', 'en');
      interpreter.hear('nobody');

      expect(audio.cut).toBe(1);
      expect(audio.played).toHaveLength(1);
      expect(said()).toEqual([['me', 'Giá tăng.', 'The price is up.']]);
    });

    it('keeps what is said while it connects, and that it ended', async () => {
      const audio = browserHasAudio();
      const sockets = liveApi();
      const server = new EventTarget();
      const starting = startInterpreter(
        () =>
          new Promise((resolve) => {
            server.addEventListener('tokens', () => {
              resolve({ kind: 'google', model: 'm', toMe: 'a', toThem: 'b' });
            });
          }),
        'them',
      );
      await vi.advanceTimersByTimeAsync(0);
      audio.hear();
      expect(sockets).toEqual([]);

      server.dispatchEvent(new Event('tokens'));
      const { interpreter } = await starting;

      expect(sessionsOf(sockets).toMe.received).toHaveLength(2);
      interpreter.stop();
    });

    it('opens new sessions only when someone speaks again', async () => {
      const audio = browserHasAudio();
      const sockets = liveApi();
      const { interpreter, statuses } = await takeTurns('me');
      interpreter.hear('nobody');

      sessionsOf(sockets).toMe.drop();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(sockets).toHaveLength(2);
      expect(statuses.at(-1)).toBe('live');

      interpreter.hear('them');
      audio.hear();
      await vi.advanceTimersByTimeAsync(0);
      expect(sockets).toHaveLength(4);
      expect(sessionsOf(sockets).toMe.received).toHaveLength(2);
    });

    it('ends at once when the last turn is long over', async () => {
      browserHasAudio();
      liveApi();
      const { interpreter } = await takeTurns('me');
      interpreter.hear('nobody');
      await vi.advanceTimersByTimeAsync(5000);

      const finished = vi.fn();
      void interpreter.finish().then(finished);
      await vi.advanceTimersByTimeAsync(0);

      expect(finished).toHaveBeenCalled();
    });

    it('gives a canned line to each turn of the fake one', async () => {
      browserHasAudio();
      const { interpreter, said } = await startInterpreter(
        () => Promise.resolve({ kind: 'fake' }),
        'me',
      );
      await vi.advanceTimersByTimeAsync(1000);
      expect(said().map(([speaker]) => speaker)).toEqual(['me']);

      interpreter.hear('them');
      await vi.advanceTimersByTimeAsync(400);
      expect(said().map(([speaker]) => speaker)).toEqual(['me', 'them']);
      interpreter.stop();
    });
  });
});
