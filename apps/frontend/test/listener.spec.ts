import type { InterpreterAccess } from '@open-lang/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeardWords } from '@/meetings/heard-words';
import type { InterpreterStatus } from '@/meetings/interpreter';
import { Listener } from '@/meetings/listener';
import { MicLevel } from '@/meetings/mic-level';
import { browserHasAudio, type FakeAudio } from './fake-audio';
import { liveApi, type LiveSocket } from './fake-live-api';

const grant = (): Promise<InterpreterAccess> =>
  Promise.resolve({ kind: 'transcribe', model: 'listen', token: 'token' });

async function startListening(requestAccess = grant) {
  const statuses: InterpreterStatus[] = [];
  const words = new HeardWords();
  const listener = new Listener({
    words,
    level: new MicLevel(),
    requestAccess,
    onStatus: (status) => statuses.push(status),
  });
  await listener.start();
  const said = () => words.current().map(({ original }) => original);
  return { listener, statuses, words, said };
}

const newest = (sockets: readonly LiveSocket[]): LiveSocket => {
  const socket = sockets.at(-1);
  if (socket === undefined) throw new Error('The page opened no session.');
  return socket;
};

const hear = (audio: FakeAudio, seconds: number, loudness?: number) => {
  for (let piece = 0; piece < seconds * 10; piece += 1) audio.hear(loudness);
};

describe('Listener', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows a draft at once, and keeps only what is certain', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses, words, said } = await startListening();
    audio.hear();
    const gemini = newest(sockets);

    gemini.drafts(' Giá tăng');
    expect(words.currentDraft()).toBe('Giá tăng');
    expect(said()).toEqual([]);
    gemini.hears(' Giá tăng 5%.', 'vi');

    expect(statuses).toEqual(['connecting', 'live']);
    expect(gemini.received[0]).toEqual({ setup: { model: 'models/listen' } });
    expect(gemini.got.sound).toBe(1);
    expect(words.currentDraft()).toBe('');
    expect(words.current()).toMatchObject([
      { speaker: null, original: 'Giá tăng 5%.', translated: '' },
    ]);
  });

  it('asks for certainty in a talk without pauses: when it is quiet, or too long', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    await startListening();
    const gemini = newest(sockets);

    hear(audio, 21);
    expect(gemini.got.cuts).toBe(0);
    hear(audio, 0.2, 0.001);
    expect(gemini.got.cuts).toBe(0);
    audio.hear(0.001);
    expect(gemini.got.cuts).toBe(1);

    hear(audio, 44);
    expect(gemini.got.cuts).toBe(1);
    hear(audio, 1);
    expect(gemini.got.cuts).toBe(2);
  });

  it('hands over to a new session before Gemini ends this one, and loses no sound', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { said } = await startListening();
    const first = newest(sockets);
    hear(audio, 9 * 60 - 1);
    first.drafts('Hết');
    await vi.advanceTimersByTimeAsync(1000);
    hear(audio, 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets).toHaveLength(2);
    const second = newest(sockets);

    // The old session still works out what it heard; the new one hears on.
    expect(first.got.cuts).toBeGreaterThan(0);
    hear(audio, 1);
    expect(first.got.sound).toBe(5400);
    expect(second.got.sound).toBe(10);
    second.hears('Phần hai.', 'vi');
    first.hears('Hết phần một.', 'vi');
    await vi.advanceTimersByTimeAsync(4000);

    expect(first.isClosed).toBe(true);
    expect(said()).toEqual(['Hết phần một.', 'Phần hai.']);
  });

  it('hands over when Gemini says it will end, though nobody speaks', async () => {
    browserHasAudio();
    const sockets = liveApi();
    await startListening();

    newest(sockets).say({ goAway: {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets).toHaveLength(2);
    expect(sockets[0]?.isClosed).toBe(false);
    await vi.advanceTimersByTimeAsync(4000);

    expect(sockets[0]?.isClosed).toBe(true);
  });

  it('goes on with the old session when the next cannot open, and then reconnects', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const access = vi.fn(grant);
    const { statuses } = await startListening(access);
    access.mockRejectedValueOnce(new Error('down'));
    newest(sockets).say({ goAway: {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toBe('live');

    newest(sockets).drop();
    expect(statuses.at(-1)).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(500);

    expect(statuses.at(-1)).toBe('live');
    expect(sockets).toHaveLength(2);
  });

  it('opens no second way back when this one is lost before the handover', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses } = await startListening();
    audio.hear();
    newest(sockets).say({ goAway: {} });
    newest(sockets).drop();
    await vi.advanceTimersByTimeAsync(500);

    expect(statuses.at(-1)).toBe('live');
    expect(sockets.filter(({ isClosed }) => !isClosed)).toHaveLength(1);
    expect(newest(sockets).got.sound).toBe(1);
  });

  it('sends what was not certain again after the connection was lost', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses, words, said } = await startListening();
    const first = newest(sockets);
    hear(audio, 5);
    first.hears('Câu một.', 'vi');
    hear(audio, 3);
    first.drafts('Câu h');
    const beganAt = Date.now();

    first.drop();
    expect(words.currentDraft()).toBe('');
    hear(audio, 2);
    await vi.advanceTimersByTimeAsync(500);

    expect(statuses).toEqual(['connecting', 'live', 'reconnecting', 'live']);
    // The last second before the certain words, and the five since.
    expect(newest(sockets).got.sound).toBe(60);
    newest(sockets).hears('Câu hai.', 'vi');
    expect(said()).toEqual(['Câu một.', 'Câu hai.']);
    expect(Date.parse(words.current()[1]?.startedAt ?? '')).toBe(beganAt + 1);
  });

  it('keeps the last two minutes while it is away, and gives up in the end', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const access = vi.fn(grant);
    const { statuses } = await startListening(access);
    access.mockRejectedValue(new Error('down'));
    newest(sockets).drop();
    hear(audio, 130);
    await vi.advanceTimersByTimeAsync(3000);
    access.mockImplementation(grant);
    for (let second = 0; second < 5; second += 1) {
      hear(audio, 1);
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(newest(sockets).got.sound).toBeGreaterThanOrEqual(1200);

    access.mockRejectedValue(new Error('down'));
    newest(sockets).drop();
    for (let second = 0; second < 120; second += 1) {
      hear(audio, 1);
      await vi.advanceTimersByTimeAsync(1000);
    }

    expect(statuses.at(-1)).toBe('failed');
    expect(audio.openMicrophones()).toBe(0);
  });

  it('waits for the last words before it closes', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { listener, said } = await startListening();
    audio.hear();

    const finished = listener.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(audio.openMicrophones()).toBe(0);
    expect(newest(sockets).got.cuts).toBe(1);
    newest(sockets).hears('Cảm ơn.', 'vi');
    newest(sockets).drafts('Chào');
    await vi.advanceTimersByTimeAsync(1000);
    expect(newest(sockets).isClosed).toBe(false);
    newest(sockets).hears('Chào anh.', 'vi');
    await vi.advanceTimersByTimeAsync(1000);
    await finished;

    expect(said()).toEqual(['Cảm ơn.', 'Chào anh.']);
    expect(newest(sockets).isClosed).toBe(true);
  });

  it('does not wait for ever for last words that never come', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { listener } = await startListening();

    void listener.finish();
    await vi.advanceTimersByTimeAsync(4000);

    expect(newest(sockets).isClosed).toBe(true);
  });

  it('says so when there is no microphone, or when it stops giving sound', async () => {
    browserHasAudio({ isMicRefused: true });
    liveApi();
    expect((await startListening()).statuses.at(-1)).toBe('no-microphone');

    browserHasAudio();
    const { statuses } = await startListening();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(statuses.at(-1)).toBe('no-microphone');
  });

  it('fails when the backend opens something else', async () => {
    browserHasAudio();
    const started = startListening(() =>
      Promise.resolve({ kind: 'google', model: 'm', toMe: 'a', toThem: 'b' }),
    );
    await vi.advanceTimersByTimeAsync(3000);

    expect((await started).statuses.at(-1)).toBe('failed');
  });

  it('opens nothing more once it is stopped', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const words = new HeardWords();
    const listener = new Listener({
      words,
      level: new MicLevel(),
      requestAccess: grant,
      onStatus: () => undefined,
    });

    const started = listener.start();
    listener.stop();
    await started;

    expect(audio.openMicrophones()).toBe(0);
    expect(sockets).toHaveLength(0);
  });

  it('closes a session that opens only once it is stopped', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const listener = new Listener({
      words: new HeardWords(),
      level: new MicLevel(),
      requestAccess: grant,
      onStatus: () => undefined,
    });

    const started = listener.start();
    await vi.waitUntil(() => sockets.length === 1, { interval: 0 });
    listener.stop();
    await started;

    expect(newest(sockets).isClosed).toBe(true);
  });

  it('plays nothing of the canned Meeting once it is stopped', async () => {
    browserHasAudio();
    const words = new HeardWords();
    const listener = new Listener({
      words,
      level: new MicLevel(),
      requestAccess: () => Promise.resolve({ kind: 'fake' }),
      onStatus: () => undefined,
    });

    const started = listener.start();
    listener.stop();
    await started;
    await vi.advanceTimersByTimeAsync(2000);

    expect(words.current()).toEqual([]);
  });
});

describe('HeardWords', () => {
  it('puts each line where it was said, and no two at the same time', () => {
    const words = new HeardWords();
    words.add('Ba.', 3000);
    words.add('Một.', 1000);
    words.add('Một rưỡi.', 1000);
    words.add(' ', 5000);

    expect(
      words
        .current()
        .map(({ original, startedAt }) => [original, Date.parse(startedAt)]),
    ).toEqual([
      ['Một.', 1000],
      ['Một rưỡi.', 1001],
      ['Ba.', 3000],
    ]);
  });
});
