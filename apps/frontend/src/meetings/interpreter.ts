import type { InterpreterAccess, MeetingLanguage } from '@open-lang/shared';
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

/** How long the last words may take to be translated after the mic closes. */
const LAST_WORDS_MS = 1500;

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

interface InterpreterOptions {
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
 * Interprets a Meeting: both translation sessions hear the one microphone. The
 * one into Vietnamese speaks for the customer, the other for the Member, and
 * each keeps quiet while its own language is spoken. Create it in the press
 * that starts it, or the browser keeps its sound off.
 */
export class Interpreter {
  private readonly audio = new AudioContext();
  private readonly speaker = new Speaker(this.audio);
  private sessions: readonly TranslationSession[] = [];
  private closeMicrophone: (() => void) | undefined;
  private cannedTimer: ReturnType<typeof setInterval> | undefined;
  private isStopped = false;
  private isReconnecting = false;

  constructor(private readonly options: InterpreterOptions) {
    this.speaker.isOn = options.isVoiceOn;
  }

  turnVoice(isOn: boolean): void {
    this.speaker.turn(isOn);
  }

  /** Closes the microphone at once, and the rest after the last words. */
  async finish(): Promise<void> {
    this.closeMicrophone?.();
    this.options.level.silence();
    this.closeMicrophone = undefined;
    if (!this.isStopped && this.sessions.length > 0) {
      for (const session of this.sessions) session.finish();
      await wait(LAST_WORDS_MS);
    }
    this.stop();
  }

  /** Closes everything at once. */
  stop(): void {
    if (this.isStopped) return;
    this.isStopped = true;
    clearInterval(this.cannedTimer);
    this.closeMicrophone?.();
    this.options.level.silence();
    this.closeSessions();
    void this.audio.close();
  }

  /** Opens the microphone and the sessions. Never rejects: see `onStatus`. */
  async start(): Promise<void> {
    this.options.onStatus('connecting');
    try {
      const access = await this.options.requestAccess();
      if (access.kind === 'fake') {
        this.playCannedLines();
        return;
      }
      if (!(await this.listen())) return;
      await this.connect(access);
      this.report('live');
    } catch (error) {
      this.giveUp('failed', error);
    }
  }

  /** Opens the microphone; false when it cannot, or is no longer wanted. */
  private async listen(): Promise<boolean> {
    try {
      const close = await openMicrophone(this.audio, (pcm) => {
        this.options.level.push(loudnessOf(pcm));
        for (const session of this.sessions) session.send(pcm);
      });
      if (this.isStopped) {
        close();
        return false;
      }
      this.closeMicrophone = close;
      return true;
    } catch (error) {
      this.giveUp('no-microphone', error);
      return false;
    }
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
      speaker: 'me' | 'them',
      isTheirs: (language: string) => boolean,
    ): TranslationEvents => ({
      onHeard: (text, language) => {
        if (isTheirs(language)) transcript.heard(speaker, text);
      },
      onTranslated: (text) => {
        transcript.translated(speaker, text);
      },
      onVoice: (base64) => {
        this.speaker.play(base64);
      },
      onLost: () => {
        link.isLost = true;
        if (link.isConnected) void this.reconnect();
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
    const sessions = opened.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    if (this.isStopped || link.isLost || sessions.length < opened.length) {
      for (const session of sessions) session.close();
      if (this.isStopped) return;
      throw new Error('The interpreter could not connect.');
    }
    this.sessions = sessions;
    link.isConnected = true;
  }

  /** Opens both sessions anew, with new tokens, after either was lost. */
  private async reconnect(): Promise<void> {
    // Without a microphone it is finishing: there is nothing left to hear.
    const isFinishing = this.closeMicrophone === undefined;
    if (this.isStopped || this.isReconnecting || isFinishing) return;
    this.isReconnecting = true;
    this.closeSessions();
    this.report('reconnecting');
    let lastError: unknown;
    for (const delay of RETRY_DELAYS_MS) {
      await wait(delay);
      if (this.hasStopped()) return;
      try {
        const access = await this.options.requestAccess();
        if (access.kind === 'google') await this.connect(access);
        this.isReconnecting = false;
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
    if (this.isStopped) return;
    this.report('live');
    const left = [...CANNED_LINES];
    this.cannedTimer = setInterval(() => {
      const line = left.shift();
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
    for (const session of this.sessions) session.close();
    this.sessions = [];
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
