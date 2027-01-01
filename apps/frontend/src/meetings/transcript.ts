import {
  MEETING_LIMITS,
  type MeetingLine,
  type MeetingSpeaker,
} from '@open-lang/shared';

/** A silence this long ends a line: what comes next is a new thought. */
const PAUSE_MS = 2500;

/** A line this long ends at the next full stop, so a long talk stays readable. */
const LONG_LINE = 240;

/** A line never grows past this, full stop or not. */
const LONGEST_LINE = MEETING_LIMITS.line / 4;

const SENTENCE_END = /[.?!…。？！]["'”’)]?\s*$/;

/** Letters and marks of Japanese and Chinese, which put no space between. */
const UNSPACED = String.raw`[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー、。！？「」]`;
const GAP_AFTER = new RegExp(
  String.raw`(${UNSPACED})\s+(?=${UNSPACED}|[\d?!])`,
  'gu',
);
const GAP_BEFORE = new RegExp(String.raw`(\d)\s+(?=${UNSPACED})`, 'gu');

/** Closes the gaps that Gemini leaves between the pieces of such words. */
const closeGaps = (text: string) =>
  text.replace(GAP_AFTER, '$1').replace(GAP_BEFORE, '$1');

/** Where one side is: the line that hears, and the one being translated. */
interface Side {
  hearing: string;
  translating: string;
  heardAt: number;
  /** When `hearing` began. */
  beganAt: number;
}

/**
 * The lines of a Meeting, built from the pieces the interpreter sends. What is
 * heard and its translation come apart, the translation about a second later,
 * so each side remembers which line its translation belongs to.
 */
export class Transcript {
  private lines: readonly MeetingLine[];
  private readonly sides: Partial<Record<MeetingSpeaker, Side>> = {};
  private lastSpeaker: MeetingSpeaker | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(
    saved: readonly MeetingLine[] = [],
    private readonly now: () => number = Date.now,
  ) {
    this.lines = saved;
  }

  /** The lines, in the order they began; a new array whenever one changes. */
  readonly current = (): readonly MeetingLine[] => this.lines;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Takes in a piece of what someone said. */
  heard(speaker: MeetingSpeaker, text: string): void {
    const at = this.now();
    const side = this.sides[speaker];
    if (side === undefined) {
      const id = this.begin(speaker, at);
      this.sides[speaker] = {
        hearing: id,
        translating: id,
        heardAt: at,
        beganAt: at,
      };
    } else {
      if (this.isOver(speaker, side, at)) {
        side.hearing = this.begin(speaker, at);
        side.beganAt = at;
        // After a silence, the line before has all its translation.
        if (at - side.heardAt > PAUSE_MS) side.translating = side.hearing;
      }
      side.heardAt = at;
    }
    this.lastSpeaker = speaker;
    this.grow(this.sides[speaker]?.hearing, 'original', text);
  }

  /** Takes in a piece of the translation of what someone said. */
  translated(speaker: MeetingSpeaker, text: string): void {
    const side = this.sides[speaker];
    // A translation of nothing heard has no line to go to.
    if (side === undefined) return;
    if (side.translating !== side.hearing) {
      const isCaughtUp =
        SENTENCE_END.test(this.find(side.translating)?.translated ?? '') ||
        this.now() - side.beganAt > PAUSE_MS;
      if (isCaughtUp) side.translating = side.hearing;
    }
    this.grow(side.translating, 'translated', text);
  }

  private isOver(speaker: MeetingSpeaker, side: Side, at: number): boolean {
    if (this.lastSpeaker !== speaker || at - side.heardAt > PAUSE_MS) {
      return true;
    }
    const said = this.find(side.hearing)?.original ?? '';
    return (
      said.length > LONGEST_LINE ||
      (said.length > LONG_LINE && SENTENCE_END.test(said))
    );
  }

  private begin(speaker: MeetingSpeaker, at: number): string {
    const id = crypto.randomUUID();
    this.lines = [
      ...this.lines,
      {
        id,
        speaker,
        original: '',
        translated: '',
        startedAt: new Date(at).toISOString(),
      },
    ];
    return id;
  }

  private find(id: string): MeetingLine | undefined {
    return this.lines.find((line) => line.id === id);
  }

  private grow(
    id: string | undefined,
    part: 'original' | 'translated',
    text: string,
  ): void {
    this.lines = this.lines.map((line) =>
      line.id === id
        ? {
            ...line,
            [part]: closeGaps(`${line[part]}${text}`)
              .trimStart()
              .slice(0, MEETING_LIMITS.line),
          }
        : line,
    );
    for (const listener of this.listeners) listener();
  }
}
