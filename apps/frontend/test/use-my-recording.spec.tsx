import { RoomContext } from '@livekit/components-react';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMyRecording } from '@/conversation/use-my-recording';
import { browserCanRecord } from './fake-recorder';
import { createUnconnectedRoom } from './unconnected-room';

async function setUp(isOn = true) {
  const liveKit = createUnconnectedRoom();
  liveKit.joins();
  await liveKit.room.localParticipant.setMicrophoneEnabled(true);
  const hook = renderHook(({ on }) => useMyRecording(on), {
    initialProps: { on: isOn },
    wrapper: ({ children }: { children: ReactNode }) => (
      <RoomContext value={liveKit.room}>{children}</RoomContext>
    ),
  });
  return { liveKit, ...hook };
}

const pass = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

/** The User speaks for two seconds, then is quiet long enough to have ended. */
async function sayATurn(
  liveKit: ReturnType<typeof createUnconnectedRoom>,
): Promise<void> {
  act(() => {
    liveKit.memberSpeaking(true);
  });
  await pass(2000);
  act(() => {
    liveKit.memberSpeaking(false);
  });
  await pass(2000);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useMyRecording', () => {
  it('records nothing until it is switched on', async () => {
    const browser = browserCanRecord();
    const { liveKit, result } = await setUp(false);

    await sayATurn(liveKit);

    expect(browser.running()).toBe(0);
    expect(result.current.url).toBeNull();
  });

  it('gives a url for a turn that ended', async () => {
    browserCanRecord();
    const { liveKit, result } = await setUp();

    await sayATurn(liveKit);

    expect(result.current.url).toBe('blob:recording-1');
  });

  it('does not end a turn at a short pause', async () => {
    browserCanRecord();
    const { liveKit, result } = await setUp();

    act(() => {
      liveKit.memberSpeaking(true);
    });
    await pass(1000);
    act(() => {
      liveKit.memberSpeaking(false);
    });
    await pass(800);
    act(() => {
      liveKit.memberSpeaking(true);
    });
    await pass(2000);

    expect(result.current.url).toBeNull();
  });

  it('keeps only the latest turn, and frees the one before', async () => {
    const browser = browserCanRecord();
    const { liveKit, result } = await setUp();

    await sayATurn(liveKit);
    await sayATurn(liveKit);

    expect(result.current.url).toBe('blob:recording-2');
    expect(browser.urls()).toEqual(['blob:recording-2']);
  });

  it('keeps at most two recordings running, however long the turn', async () => {
    const browser = browserCanRecord();
    const { liveKit } = await setUp();
    act(() => {
      liveKit.memberSpeaking(true);
    });

    await pass(120_000);

    expect(browser.running()).toBeLessThanOrEqual(2);
    expect(browser.running()).toBeGreaterThan(0);
  });

  it('ends the turn when the mic is turned off, and records nothing after', async () => {
    const browser = browserCanRecord();
    const { liveKit, result } = await setUp();
    act(() => {
      liveKit.memberSpeaking(true);
    });
    await pass(2000);

    await act(async () => {
      await liveKit.room.localParticipant.setMicrophoneEnabled(false);
    });
    await pass(20_000);

    expect(result.current.url).toBe('blob:recording-1');
    expect(browser.running()).toBe(0);
  });

  it('stops recording and frees the url when the lesson is left', async () => {
    const browser = browserCanRecord();
    const { liveKit, unmount } = await setUp();
    await sayATurn(liveKit);

    unmount();

    expect(browser.running()).toBe(0);
    expect(browser.urls()).toEqual([]);
  });

  it('sends nothing over the network', async () => {
    browserCanRecord();
    const fetched = vi.spyOn(globalThis, 'fetch');
    const { liveKit } = await setUp();

    await sayATurn(liveKit);

    expect(fetched).not.toHaveBeenCalled();
    expect(liveKit.sentTexts()).toEqual([]);
  });

  it('says so when the browser cannot record', async () => {
    const { result } = await setUp();

    expect(result.current.isSupported).toBe(false);
  });
});
