/** How many of the last pieces the waveform shows, a tenth of a second each. */
const KEPT = 28;

const SILENCE: readonly number[] = Array.from({ length: KEPT }, () => 0);

/** How loud the microphone was just now, oldest first, for the waveform. */
export class MicLevel {
  private levels = SILENCE;
  private readonly listeners = new Set<() => void>();

  readonly current = (): readonly number[] => this.levels;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  push(loudness: number): void {
    this.set([...this.levels.slice(1), loudness]);
  }

  /** The microphone closed. */
  silence(): void {
    this.set(SILENCE);
  }

  private set(levels: readonly number[]): void {
    this.levels = levels;
    for (const listener of this.listeners) listener();
  }
}
