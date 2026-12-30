import { onTestFinished, vi } from 'vitest';

/** What a browser that can record was asked to do. */
export interface FakeRecording {
  /** How many recordings are running now. */
  running: () => number;
  /** The object URLs made and not freed yet. */
  urls: () => string[];
  /** The object URLs that were played, oldest first. */
  played: string[];
}

/**
 * Gives jsdom a MediaRecorder and object URLs for the current test: each
 * recorder hands over one chunk when it is stopped, with `sound` in it.
 */
export function browserCanRecord(sound = 'sound'): FakeRecording {
  const running = new Set<object>();
  const urls = new Set<string>();
  const played: string[] = [];
  let made = 0;

  class Recorder extends EventTarget {
    readonly mimeType = 'audio/webm';
    start(): void {
      running.add(this);
    }

    stop(): void {
      if (!running.delete(this)) return;
      const data = new Event('dataavailable');
      Object.assign(data, { data: new Blob([sound]) });
      this.dispatchEvent(data);
      this.dispatchEvent(new Event('stop'));
    }
  }

  vi.stubGlobal('MediaRecorder', Recorder);
  vi.stubGlobal(
    'MediaStream',
    class {
      constructor(readonly tracks: unknown[]) {}
    },
  );
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL(): string {
        made += 1;
        const url = `blob:recording-${String(made)}`;
        urls.add(url);
        return url;
      }

      static revokeObjectURL(url: string): void {
        urls.delete(url);
      }
    },
  );
  const play = vi
    .spyOn(HTMLMediaElement.prototype, 'play')
    .mockImplementation(function (this: HTMLMediaElement) {
      played.push(this.src);
      return Promise.resolve();
    });
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, 'pause')
    .mockImplementation(() => undefined);
  onTestFinished(() => {
    vi.unstubAllGlobals();
    play.mockRestore();
    pause.mockRestore();
  });
  return { running: () => running.size, urls: () => [...urls], played };
}
