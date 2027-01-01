import { onTestFinished, vi } from 'vitest';
import { browserHasMicrophone } from './fake-microphone';

/** The audio of the browser: what was played, and how the mic is fed. */
export interface FakeAudio {
  /** When each piece of sound that was played starts, in seconds. */
  readonly played: number[];
  /** How many pieces were cut off. */
  cut: number;
  /** Moves the audio clock. */
  currentTime: number;
  /** The mic hears a tenth of a second of sound, this loud. */
  readonly hear: (loudness?: number) => void;
  readonly openMicrophones: () => number;
  closed: number;
}

/** Gives jsdom an AudioContext and a microphone for the current test. */
export function browserHasAudio({ isMicRefused = false } = {}): FakeAudio {
  const ports = new Set<{ onmessage: ((event: object) => void) | null }>();
  const { open } = browserHasMicrophone({ isRefused: isMicRefused });
  const audio: FakeAudio = {
    played: [],
    cut: 0,
    currentTime: 0,
    closed: 0,
    hear: (loudness = 0.5) => {
      for (const port of ports) {
        port.onmessage?.({ data: new Float32Array(4800).fill(loudness) });
      }
    },
    openMicrophones: open,
  };
  class FakeAudioContext {
    readonly sampleRate = 48_000;
    readonly destination = {};
    readonly audioWorklet = { addModule: () => Promise.resolve() };
    get currentTime() {
      return audio.currentTime;
    }
    createMediaStreamSource() {
      return { connect: vi.fn(), disconnect: vi.fn() };
    }
    createBuffer(_channels: number, length: number, rate: number) {
      return { duration: length / rate, copyToChannel: vi.fn() };
    }
    createBufferSource() {
      return {
        connect: vi.fn(),
        start: (at: number) => audio.played.push(at),
        stop: () => {
          audio.cut += 1;
        },
      };
    }
    resume() {
      return Promise.resolve();
    }
    close() {
      audio.closed += 1;
      return Promise.resolve();
    }
  }
  class FakeWorkletNode {
    readonly port = { onmessage: null };
    constructor() {
      ports.add(this.port);
    }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal('AudioWorkletNode', FakeWorkletNode);
  onTestFinished(() => {
    ports.clear();
  });
  return audio;
}

/** 16-bit PCM of one loudness, from 0 to 1, as the model sends it. */
export function spokenPcm(seconds: number, loudness: number): string {
  const samples = new Int16Array(seconds * 24_000).fill(loudness * 32_767);
  return Buffer.from(samples.buffer).toString('base64');
}
