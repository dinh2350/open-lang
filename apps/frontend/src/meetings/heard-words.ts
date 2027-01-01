import { MEETING_LIMITS, type MeetingLine } from '@open-lang/shared';

/**
 * What one microphone heard of a Meeting: the lines that are certain, and a
 * draft of what is being said. The draft may hold words nobody said, so it is
 * only shown, never saved.
 */
export class HeardWords {
  private lines: readonly MeetingLine[];
  private draft = '';
  private readonly listeners = new Set<() => void>();

  constructor(saved: readonly MeetingLine[] = []) {
    this.lines = saved;
  }

  /** The lines, in the order they were said; a new array whenever one is added. */
  readonly current = (): readonly MeetingLine[] => this.lines;

  /** What is being said, as far as it is understood; empty in a silence. */
  readonly currentDraft = (): string => this.draft;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  sketch(draft: string): void {
    this.draft = draft.trim();
    this.tell();
  }

  /**
   * Takes in what was said from `beganAt` on. It goes after everything that
   * began before it, however late it comes.
   */
  add(text: string, beganAt: number): void {
    const original = text.trim().slice(0, MEETING_LIMITS.line);
    if (original === '') return;
    const place = this.lines.findLastIndex(
      ({ startedAt }) => Date.parse(startedAt) <= beganAt,
    );
    const before = place === -1 ? undefined : this.lines.at(place);
    const line: MeetingLine = {
      id: crypto.randomUUID(),
      speaker: null,
      original,
      translated: '',
      // No two lines begin at once, or the backend could not order them.
      startedAt: new Date(
        before === undefined
          ? beganAt
          : Math.max(beganAt, Date.parse(before.startedAt) + 1),
      ).toISOString(),
    };
    this.lines = this.lines.toSpliced(place + 1, 0, line);
    this.tell();
  }

  private tell(): void {
    for (const listener of this.listeners) listener();
  }
}
