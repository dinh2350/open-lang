import { fromSpokenPcm, SPOKEN_RATE } from './pcm';

/** Below this loudness a piece holds no speech. */
const SILENCE = 0.01;

/** Silence is skipped while this many seconds still wait to be played. */
const CATCH_UP_SECONDS = 0.3;

/**
 * Plays the spoken translation, piece after piece. The model sends silence
 * too, between sentences; it is dropped when there is speech to catch up on,
 * so the voice does not fall behind the room.
 */
export class Speaker {
  isOn = true;
  private endsAt = 0;
  /** What waits to be played, while someone must not be talked over. */
  private held: string[] | undefined;
  private readonly playing = new Set<AudioBufferSourceNode>();

  constructor(private readonly audio: AudioContext) {}

  play(base64: string): void {
    if (!this.isOn) return;
    if (this.held !== undefined) {
      this.held.push(base64);
      return;
    }
    const samples = fromSpokenPcm(base64);
    const now = this.audio.currentTime;
    const waiting = this.endsAt - now;
    const isSilent = samples.every((sample) => Math.abs(sample) < SILENCE);
    if (
      samples.length === 0 ||
      (isSilent && (waiting <= 0 || waiting > CATCH_UP_SECONDS))
    ) {
      return;
    }
    const buffer = this.audio.createBuffer(1, samples.length, SPOKEN_RATE);
    buffer.copyToChannel(samples, 0);
    const source = this.audio.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audio.destination);
    source.onended = () => {
      this.playing.delete(source);
    };
    this.playing.add(source);
    const startsAt = Math.max(now, this.endsAt);
    source.start(startsAt);
    this.endsAt = startsAt + buffer.duration;
  }

  /** Turns the voice on or off; off also cuts what is being said. */
  turn(isOn: boolean): void {
    this.isOn = isOn;
    if (!isOn) this.hush();
  }

  /** Cuts what is being said, and keeps what comes for `release`. */
  hold(): void {
    this.hush();
    this.held = [];
  }

  /** Plays what came since `hold`, and goes on as before it. */
  release(): void {
    const held = this.held ?? [];
    this.held = undefined;
    for (const base64 of held) this.play(base64);
  }

  private hush(): void {
    if (this.held !== undefined) this.held = [];
    for (const source of this.playing) source.stop();
    this.playing.clear();
    this.endsAt = 0;
  }
}
