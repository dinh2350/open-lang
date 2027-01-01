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
  for (let piece = 0; piece < Math.round(seconds * 10); piece += 1) {
    audio.hear(loudness);
  }
};

/** Gemini is certain of a sentence that ended so many seconds in. */
const settles = (gemini: LiveSocket, text: string, at?: number) => {
  gemini.hears(text, 'vi');
  gemini.rests(at);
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

  it('asks for certainty in a talk without pauses: at a breath, or when it gets long', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    await startListening();
    const gemini = newest(sockets);
    gemini.notices();

    hear(audio, 21);
    hear(audio, 0.2, 0.001);
    expect(gemini.got.cuts).toBe(0);
    audio.hear(0.001);
    expect(gemini.got.cuts).toBe(1);

    hear(audio, 44.9);
    expect(gemini.got.cuts).toBe(1);
    hear(audio, 0.2);
    expect(gemini.got.cuts).toBe(2);
  });

  it('does not ask while nobody speaks', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    await startListening();

    hear(audio, 60, 0.001);

    expect(newest(sockets).got.cuts).toBe(0);
  });

  it('hands over between two sentences, long before Gemini ends the session', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { said } = await startListening();
    const first = newest(sockets);
    hear(audio, 295);
    first.notices();
    hear(audio, 6);
    await vi.advanceTimersByTimeAsync(0);
    const second = newest(sockets);
    expect(sockets).toHaveLength(2);
    expect(second.got.sound).toBe(0);

    // The next breath will do, though the sentence is not long.
    hear(audio, 0.3, 0.001);
    expect(first.got.cuts).toBe(1);
    hear(audio, 0.7);
    settles(first, 'Hết phần một.', 301.3);

    expect(first.isClosed).toBe(true);
    // Only what came after that sentence.
    expect(second.got.sound).toBe(7);
    settles(second, 'Phần hai.');
    expect(said()).toEqual(['Hết phần một.', 'Phần hai.']);
  });

  it('hands over at once when Gemini says it will end and nobody speaks', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    await startListening();
    hear(audio, 30);

    newest(sockets).say({ goAway: {} });
    await vi.advanceTimersByTimeAsync(0);

    expect(sockets[0]?.isClosed).toBe(true);
    // A word may just have begun.
    expect(newest(sockets).got.sound).toBe(10);
  });

  it('tries again later when the next session cannot open', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const access = vi.fn(grant);
    const { statuses } = await startListening(access);
    access.mockRejectedValueOnce(new Error('down'));
    hear(audio, 300);
    await vi.advanceTimersByTimeAsync(0);
    hear(audio, 29);
    await vi.advanceTimersByTimeAsync(0);
    expect(access).toHaveBeenCalledTimes(2);

    hear(audio, 2);
    await vi.advanceTimersByTimeAsync(0);

    expect(sockets).toHaveLength(2);
    expect(statuses).toEqual(['connecting', 'live']);
  });

  it('uses the next session at once when this one is lost before the handover', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses } = await startListening();
    newest(sockets).notices();
    audio.hear();
    newest(sockets).say({ goAway: {} });
    await vi.advanceTimersByTimeAsync(0);

    sockets[0]?.drop();

    expect(statuses.at(-1)).toBe('live');
    expect(newest(sockets).got.sound).toBe(1);
  });

  it('needs no next session when this one is lost while it opens, or it is itself', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { statuses } = await startListening();
    newest(sockets).notices();
    newest(sockets).say({ goAway: {} });
    await vi.advanceTimersByTimeAsync(0);
    newest(sockets).drop();
    expect(statuses.at(-1)).toBe('live');

    sockets[0]?.say({ goAway: {} });
    sockets[0]?.drop();
    await vi.advanceTimersByTimeAsync(500);

    expect(statuses.at(-1)).toBe('live');
    expect(sockets.filter(({ isClosed }) => !isClosed)).toHaveLength(1);
  });

  it('sends again what Gemini heard but told nothing of, once', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { said } = await startListening();
    const first = newest(sockets);
    hear(audio, 10);
    first.notices(8);
    hear(audio, 5);
    first.drafts('Ò, vậy chốt là giảm 5%');
    first.rests();
    await vi.advanceTimersByTimeAsync(500);

    const second = newest(sockets);
    expect(first.isClosed).toBe(true);
    // The sentence, and a second before it.
    expect(second.got.sound).toBe(80);
    second.notices(1);
    second.drafts('Ò, vậy chốt là giảm 5%');
    second.rests();
    await vi.advanceTimersByTimeAsync(500);
    expect(sockets).toHaveLength(2);

    settles(second, 'Cảm ơn.');
    expect(said()).toEqual(['Cảm ơn.']);
  });

  it('takes a noise for what it is', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { words } = await startListening();
    audio.hear();
    newest(sockets).notices();
    newest(sockets).drafts('Ừ');

    newest(sockets).rests();

    expect(newest(sockets).isClosed).toBe(false);
    expect(words.currentDraft()).toBe('');
  });

  it('sends what was not certain again after the connection was lost', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { statuses, words, said } = await startListening();
    const first = newest(sockets);
    hear(audio, 5);
    settles(first, 'Câu một.', 4);
    hear(audio, 3);
    first.notices(5);
    first.drafts('Câu h');
    const beganAt = Date.now();

    first.drop();
    expect(words.currentDraft()).toBe('');
    hear(audio, 2);
    await vi.advanceTimersByTimeAsync(500);

    expect(statuses).toEqual(['connecting', 'live', 'reconnecting', 'live']);
    expect(newest(sockets).got.sound).toBe(60);
    settles(newest(sockets), 'Câu hai.');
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

  it('waits for the last words before it closes, however far Gemini is behind', async () => {
    const audio = browserHasAudio();
    const sockets = liveApi();
    const { listener, said } = await startListening();
    hear(audio, 20);
    const gemini = newest(sockets);
    gemini.notices(1);

    const finished = listener.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(audio.openMicrophones()).toBe(0);
    expect(gemini.got.cuts).toBe(1);
    settles(gemini, 'Cảm ơn.', 10);
    await vi.advanceTimersByTimeAsync(1000);
    expect(gemini.isClosed).toBe(false);
    gemini.notices(11);
    settles(gemini, 'Chào anh.', 19.9);
    await finished;

    expect(said()).toEqual(['Cảm ơn.', 'Chào anh.']);
    expect(gemini.isClosed).toBe(true);
  });

  it('waits a little for words said only just now, and not for ever', async () => {
    browserHasAudio();
    const sockets = liveApi();
    const { listener } = await startListening();

    void listener.finish();
    await vi.advanceTimersByTimeAsync(1400);
    expect(newest(sockets).isClosed).toBe(false);
    newest(sockets).notices();
    await vi.advanceTimersByTimeAsync(8200);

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
