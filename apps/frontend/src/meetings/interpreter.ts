import type {
  InterpreterAccess,
  MeetingLanguage,
  MeetingSpeaker,
} from '@open-lang/shared';
import type { MicLevel } from './mic-level';
import { openMicrophone } from './microphone';
import { loudnessOf } from './pcm';
import { Speaker } from './speaker';
import { isSameLanguage } from './stray-words';
import type { Transcript } from './transcript';
import {
  openTranslation,
  type TranslationEvents,
  type TranslationSession,
} from './translation-session';

/** How long the last words may take to be translated after they are said. */
const LAST_WORDS_MS = 2500;

/** How much is kept of what is said before the sessions are open. */
const MOST_WAITING = 400;

/** How long to wait before each try to reconnect; after the last, it gives up. */
const RETRY_DELAYS_MS = [500, 2000, 5000] as const;

/** How fast the canned interpreter talks. */
const CANNED_LINE_MS = 400;

const CANNED_LINES = [
  [
    'them',
    'Hello, thank you for meeting us.',
    'Xin chào, cảm ơn đã gặp chúng tôi.',
  ],
  ['me', 'Giá là năm mươi nghìn đô.', 'The price is fifty thousand dollars.'],
  [
    'them',
    'Please send the quotation by Friday.',
    'Vui lòng gửi báo giá trước thứ sáu.',
  ],
] as const;

/**
 * Where the interpreter is. `no-microphone` and `failed` are ends: it has
 * stopped, and the Member may start it again.
 */
export type InterpreterStatus =
  'connecting' | 'live' | 'reconnecting' | 'no-microphone' | 'failed';

/**
 * Whom the interpreter listens to: one side, whose turn it is, or `both`,
 * telling them apart by their language.
 */
export type Hearing = MeetingSpeaker | 'both' | 'nobody';

const SIDES = ['them', 'me'] as const;

const isHeardIn = (side: MeetingSpeaker, hearing: Hearing) =>
  hearing === side || hearing === 'both';

interface InterpreterOptions {
  /** Whom to listen to first. */
  readonly hearing: Hearing;
  readonly transcript: Transcript;
  /** The customer's language. */
  readonly language: MeetingLanguage;
  readonly isVoiceOn: boolean;
  /** Told how loud the microphone is. */
  readonly level: MicLevel;
  /** Asks the backend for the tokens of one connection. */
  readonly requestAccess: () => Promise<InterpreterAccess>;
  readonly onStatus: (status: InterpreterStatus) => void;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const VIETNAMESE = 'vi';

const isVietnamese = (language: string) => isSameLanguage(language, VIETNAMESE);

/**
 * Interprets a Meeting with two translation sessions and one microphone. The
 * session into Vietnamese speaks for the customer, the other for the Member.
 * Taking turns, only the session of whose turn it is hears them, and their
 * translation is spoken once they are done. Listening to both sides, both
 * sessions hear everything, and each keeps quiet while its own language is
 * spoken. Create it in the press that starts it, or the browser keeps its
 * sound off.
 */
export class Interpreter {
  private readonly audio = new AudioContext();
  private readonly speaker = new Speaker(this.audio);
  /** The open sessions, by the side each translates. */
  private sessions: Partial<Record<MeetingSpeaker, TranslationSession>> = {};
  /** What was said while no session was open, for when one is. */
  private waiting: {
    readonly side: MeetingSpeaker;
    readonly pcm: Uint8Array | 'end';
  }[] = [];
  private hearing: Hearing;
  /** Who was last listened to, and so whose the words still to come are. */
  private lastHeard: Hearing;
  /** When someone last stopped being listened to. */
  private heardUntil = Number.NEGATIVE_INFINITY;
  private closeMicrophone: (() => void) | undefined;
  private cannedTimer: ReturnType<typeof setInterval> | undefined;
  private cannedLines: (typeof CANNED_LINES)[number][] = [];
  private isFake = false;
  private isStopped = false;
  /** Opening sessions, for the first time or anew. */
  private isConnecting = true;

  constructor(private readonly options: InterpreterOptions) {
    this.speaker.isOn = options.isVoiceOn;
    this.hearing = options.hearing;
    this.lastHeard = options.hearing;
    if (this.isTurn()) this.speaker.hold();
  }

  /** Listens to someone else from now on; who spoke until now is done. */
  hear(hearing: Hearing): void {
    if (this.isStopped || hearing === this.hearing) return;
    this.endTurn();
    this.hearing = hearing;
    if (this.isTurn()) this.speaker.hold();
    else this.speaker.release();
    if (hearing === 'nobody') return;
    this.lastHeard = hearing;
    if (this.isFake) this.playCannedLines();
    else if (!this.isConnecting && !this.isConnected()) {
      void this.reconnect(0);
    }
  }

  turnVoice(isOn: boolean): void {
    this.speaker.turn(isOn);
  }

  /** Closes the microphone at once, and the rest after the last words. */
  async finish(): Promise<void> {
    this.stopListening();
    this.hear('nobody');
    const left = this.heardUntil + LAST_WORDS_MS - Date.now();
    if (!this.isStopped && this.isConnected() && left > 0) await wait(left);
    this.stop();
  }

  /** Closes everything at once. */
  stop(): void {
    if (this.isStopped) return;
    this.isStopped = true;
    clearInterval(this.cannedTimer);
    this.stopListening();
    this.options.level.silence();
    this.closeSessions();
    void this.audio.close();
  }

  /** Opens the microphone and the sessions. Never rejects: see `onStatus`. */
  async start(): Promise<void> {
    this.options.onStatus('connecting');
    try {
      // Both at once, so the first words are not lost while the tokens come.
      const microphone = this.listen();
      const access = await this.options.requestAccess();
      if (access.kind === 'fake') {
        void microphone.then(() => {
          this.stopListening();
        });
        this.isFake = true;
        this.report('live');
        this.playCannedLines();
        return;
      }
      const problem = await microphone;
      if (problem !== undefined) this.giveUp('no-microphone', problem);
      if (this.isStopped) return;
      if (access.kind !== 'google') {
        throw new Error('The backend opened no translation.');
      }
      await this.connect(access);
      this.report('live');
    } catch (error) {
      this.giveUp('failed', error);
    }
  }

  /** Opens the microphone. Never rejects: gives why it cannot. */
  private async listen(): Promise<Error | undefined> {
    try {
      const close = await openMicrophone(this.audio, (pcm) => {
        if (this.hearing === 'nobody') return;
        this.options.level.push(loudnessOf(pcm));
        for (const side of SIDES) {
          if (isHeardIn(side, this.hearing)) this.pass(side, pcm);
        }
      });
      if (this.isStopped) close();
      else this.closeMicrophone = close;
      return undefined;
    } catch (error) {
      return new Error('The microphone did not open.', { cause: error });
    }
  }

  private stopListening(): void {
    this.closeMicrophone?.();
    this.closeMicrophone = undefined;
  }

  private isTurn(): boolean {
    return this.hearing === 'me' || this.hearing === 'them';
  }

  private isConnected(): boolean {
    return this.sessions.me !== undefined;
  }

  /** Hands a session what was said, or that it was all, once it is open. */
  private pass(side: MeetingSpeaker, pcm: Uint8Array | 'end'): void {
    const session = this.sessions[side];
    if (session === undefined) {
      this.waiting = [...this.waiting, { side, pcm }].slice(-MOST_WAITING);
    } else if (pcm === 'end') session.finish();
    else session.send(pcm);
  }

  /** Has the last words of who was listened to translated. */
  private endTurn(): void {
    if (this.hearing === 'nobody') return;
    for (const side of SIDES) {
      if (isHeardIn(side, this.hearing)) this.pass(side, 'end');
    }
    this.heardUntil = Date.now();
    this.options.level.silence();
  }

  private async connect(
    access: Extract<InterpreterAccess, { kind: 'google' }>,
  ): Promise<void> {
    const { transcript, language: customer } = this.options;
    const link: { isConnected: boolean; isLost: boolean } = {
      isConnected: false,
      isLost: false,
    };
    const eventsOf = (
      speaker: MeetingSpeaker,
      isTheirs: (language: string) => boolean,
    ): TranslationEvents => ({
      isTurn: () => this.lastHeard !== 'both',
      onHeard: (text, language) => {
        // Whose turn it is counts for more than what Gemini takes it for.
        if (this.lastHeard !== 'both' || isTheirs(language)) {
          transcript.heard(speaker, text);
        }
      },
      onTranslated: (text) => {
        transcript.translated(speaker, text);
      },
      onVoice: (base64) => {
        // The end of an earlier turn would only confuse who speaks now.
        if (this.isTurn() && this.hearing !== speaker) return;
        this.speaker.play(base64);
      },
      onLost: () => {
        link.isLost = true;
        if (link.isConnected) this.lose();
      },
    });
    const { model, toMe, toThem } = access;
    const opened = await Promise.allSettled([
      openTranslation(
        { model, token: toMe, target: VIETNAMESE, customer },
        eventsOf('them', (language) => !isVietnamese(language)),
      ),
      openTranslation(
        { model, token: toThem, target: customer, customer },
        eventsOf('me', isVietnamese),
      ),
    ]);
    const [them, me] = opened.map((result) =>
      result.status === 'fulfilled' ? result.value : undefined,
    );
    if (
      this.isStopped ||
      link.isLost ||
      them === undefined ||
      me === undefined
    ) {
      them?.close();
      me?.close();
      if (this.isStopped) return;
      throw new Error('The interpreter could not connect.');
    }
    this.sessions = { them, me };
    link.isConnected = true;
    this.isConnecting = false;
    const { waiting } = this;
    this.waiting = [];
    for (const { side, pcm } of waiting) this.pass(side, pcm);
  }

  /** A session was lost. While nobody speaks, new ones can wait. */
  private lose(): void {
    this.closeSessions();
    if (this.hearing !== 'nobody') void this.reconnect();
  }

  /** Opens both sessions anew, with new tokens, after either was lost. */
  private async reconnect(
    firstDelay: number = RETRY_DELAYS_MS[0],
  ): Promise<void> {
    // Without a microphone it is finishing: there is nothing left to hear.
    const isFinishing = this.closeMicrophone === undefined;
    if (this.isStopped || this.isConnecting || isFinishing) return;
    this.isConnecting = true;
    this.report('reconnecting');
    let lastError: unknown;
    for (const delay of [firstDelay, ...RETRY_DELAYS_MS.slice(1)]) {
      await wait(delay);
      if (this.hasStopped()) return;
      try {
        const access = await this.options.requestAccess();
        if (access.kind === 'google') await this.connect(access);
        this.report('live');
        return;
      } catch (error) {
        lastError = error;
      }
    }
    this.giveUp('failed', lastError);
  }

  /** Read after an await, when it may have changed. */
  private hasStopped(): boolean {
    return this.isStopped;
  }

  private playCannedLines(): void {
    clearInterval(this.cannedTimer);
    if (this.isStopped) return;
    this.cannedLines = CANNED_LINES.filter(([side]) =>
      isHeardIn(side, this.hearing),
    );
    this.cannedTimer = setInterval(() => {
      const line = this.cannedLines.shift();
      if (line === undefined) {
        clearInterval(this.cannedTimer);
        return;
      }
      const [speaker, original, translated] = line;
      this.options.transcript.heard(speaker, original);
      this.options.transcript.translated(speaker, translated);
    }, CANNED_LINE_MS);
  }

  private closeSessions(): void {
    this.sessions.them?.close();
    this.sessions.me?.close();
    this.sessions = {};
  }

  private giveUp(status: InterpreterStatus, error: unknown): void {
    if (this.isStopped) return;
    console.warn('The interpreter stopped:', error);
    this.stop();
    this.options.onStatus(status);
  }

  /** A stopped interpreter has nothing more to say of itself. */
  private report(status: InterpreterStatus): void {
    if (!this.isStopped) this.options.onStatus(status);
  }
}
