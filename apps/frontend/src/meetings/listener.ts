import type { InterpreterAccess } from '@open-lang/shared';
import type { HeardWords } from './heard-words';
import type { InterpreterStatus } from './interpreter';
import type { MicLevel } from './mic-level';
import { openMicrophone } from './microphone';
import { loudnessOf } from './pcm';
import {
  openTranscription,
  type TranscriptionSession,
} from './transcription-session';

/** The microphone hands over its sound in pieces this long. */
const PIECES_A_SECOND = 10;

/**
 * Gemini is certain of what was said only after a pause. In a talk without
 * one it is asked: at the first quiet moment after a while, or at the latest
 * after a longer one. The longer it is left, the more it may leave out.
 */
const CUT_AFTER = 20 * PIECES_A_SECOND;
const CUT_AT_LATEST = 45 * PIECES_A_SECOND;

/** A moment is quiet when it is this much softer than the talk around it. */
const QUIET = 0.6;

/** So many such moments in a row are a breath between words, not a letter. */
const PAUSE = 3;

/** Gemini ends a session after 10 minutes; the next one takes over before. */
const SESSION_PIECES = 9 * 60 * PIECES_A_SECOND;

/** How much sound is kept for when the connection is back: two minutes. */
const MOST_OWED = 120 * PIECES_A_SECOND;

/** What may have been said since, when Gemini is certain by itself. */
const SAID_SINCE = PIECES_A_SECOND;

/** How long Gemini may take to be certain once it is asked. */
const CERTAIN_WITHIN_MS = 4000;

/** How long it may take until words that were just said show up. */
const JUST_SAID_MS = 1500;

/** How soon the next words show up when there are more, and how often to look. */
const NEXT_WORDS_MS = 1000;
const MOST_LOOKS = 3;

/** How long the end waits for a connection that is on its way. */
const CONNECTED_WITHIN_MS = 10_000;

/** How long to wait before each try to reconnect: as long as sound is kept. */
const RETRY_DELAYS_MS = [
  500, 2000, 5000, 10_000, 15_000, 20_000, 30_000, 30_000,
] as const;

/** A microphone that gives nothing at two looks in a row is gone. */
const LOOK_MS = 5000;

/** How fast the canned Meeting goes. */
const CANNED_LINE_MS = 400;

const CANNED_LINES = [
  'Chào mọi người, hôm nay mình họp về báo giá cho ABC Trading.',
  'Khách chê giá năm mươi nghìn đô hơi cao, họ muốn giảm 10%.',
  'Anh Nam gửi lại báo giá mới trước thứ Sáu nhé.',
] as const;

interface ListenerOptions {
  readonly words: HeardWords;
  /** Told how loud the microphone is. */
  readonly level: MicLevel;
  /** Asks the backend for the token of one session. */
  readonly requestAccess: () => Promise<InterpreterAccess>;
  readonly onStatus: (status: InterpreterStatus) => void;
}

/** One session, and when what it is not certain of yet began to be said. */
interface Link {
  session?: TranscriptionSession;
  beganAt?: number;
  isLost: boolean;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Listens to a Meeting with one microphone and writes down what is said,
 * however long it takes: sound is kept until Gemini is certain of it, and is
 * sent again when the connection was lost. The sound itself is stored nowhere.
 */
export class Listener {
  private readonly audio = new AudioContext();
  private link: Link | undefined;
  /** The session before, which hears no more but owes its last words. */
  private retiring: Link | undefined;
  /** Whether the session that takes over is being opened. */
  private isOpeningNext = false;
  /** The sound Gemini is not certain of yet, sent or waiting to be. */
  private owed: Uint8Array[] = [];
  /** How much of it had been sent when Gemini was asked to be certain. */
  private cutAt: number | undefined;
  private cutTimer: ReturnType<typeof setTimeout> | undefined;
  /** How many pieces there were since the last cut, and how loud in all. */
  private pieces = 0;
  private loudness = 0;
  /** How many quiet moments there were in a row just now. */
  private quiet = 0;
  private sessionPieces = 0;
  private connecting: Promise<void> | undefined;
  private closeMicrophone: (() => void) | undefined;
  private lookTimer: ReturnType<typeof setInterval> | undefined;
  private cannedTimer: ReturnType<typeof setInterval> | undefined;
  /** Looks at the microphone since it last gave sound. */
  private looks = 0;
  /** Who waits for Gemini to be certain. */
  private waiting: (() => void)[] = [];
  private isStopped = false;

  constructor(private readonly options: ListenerOptions) {}

  /** Opens the microphone and a session. Never rejects: see `onStatus`. */
  async start(): Promise<void> {
    this.options.onStatus('connecting');
    // Both at once, so the first words are not lost while the token comes.
    const microphone = this.openMicrophone();
    this.connecting = this.connect([0, ...RETRY_DELAYS_MS.slice(0, 2)]);
    const problem = await microphone;
    if (problem !== undefined && this.cannedTimer === undefined) {
      this.giveUp('no-microphone', problem);
    }
    await this.connecting;
  }

  /** Closes the microphone at once, and the rest after the last words. */
  async finish(): Promise<void> {
    this.stopListening();
    await Promise.race([this.connecting, wait(CONNECTED_WITHIN_MS)]);
    await this.catchUp();
    // After a lost connection Gemini may still be behind: what it was certain
    // of may not have been the last words.
    for (let look = 0; look < MOST_LOOKS && !this.isStopped; look += 1) {
      await wait(NEXT_WORDS_MS);
      if (this.link?.beganAt === undefined) break;
      await this.catchUp();
    }
    this.stop();
  }

  /** Has Gemini be certain of all that was said until now, if it can. */
  async catchUp(): Promise<void> {
    if (this.isStopped || this.link === undefined) return;
    const isSilent = this.link.beganAt === undefined;
    const certain = new Promise<void>((resolve) => {
      this.waiting.push(resolve);
    });
    this.cut();
    // Nothing seems to be left to say, unless it was said only just now.
    await (isSilent ? Promise.race([certain, wait(JUST_SAID_MS)]) : certain);
  }

  /** Closes everything at once. */
  stop(): void {
    if (this.isStopped) return;
    this.isStopped = true;
    clearInterval(this.cannedTimer);
    clearTimeout(this.cutTimer);
    this.stopListening();
    this.link?.session?.close();
    this.retiring?.session?.close();
    this.options.words.sketch('');
    this.release();
    void this.audio.close();
  }

  /** Opens the microphone. Never rejects: gives why it cannot. */
  private async openMicrophone(): Promise<Error | undefined> {
    try {
      const close = await openMicrophone(this.audio, (pcm) => {
        this.hear(pcm);
      });
      if (this.isStopped) {
        close();
        return undefined;
      }
      this.closeMicrophone = close;
      // Safari may start it suspended when the press was on another page.
      await this.audio.resume();
      this.lookTimer = setInterval(() => {
        this.looks += 1;
        if (this.looks > 2) {
          this.giveUp('no-microphone', new Error('The microphone went quiet.'));
        }
      }, LOOK_MS);
      return undefined;
    } catch (error) {
      return new Error('The microphone did not open.', { cause: error });
    }
  }

  private stopListening(): void {
    clearInterval(this.lookTimer);
    this.closeMicrophone?.();
    this.closeMicrophone = undefined;
    this.options.level.silence();
  }

  private hear(pcm: Uint8Array): void {
    const loudness = loudnessOf(pcm);
    this.looks = 0;
    this.options.level.push(loudness);
    this.owed.push(pcm);
    if (this.owed.length > MOST_OWED) {
      this.owed.shift();
      if (this.cutAt !== undefined) this.cutAt = Math.max(0, this.cutAt - 1);
    }
    if (this.link === undefined) return;
    this.link.session?.send(pcm);
    this.pieces += 1;
    this.loudness += loudness;
    this.sessionPieces += 1;
    const isQuiet = loudness < (this.loudness / this.pieces) * QUIET;
    this.quiet = isQuiet ? this.quiet + 1 : 0;
    const isPause = this.quiet >= PAUSE;
    if (this.pieces >= (isPause ? CUT_AFTER : CUT_AT_LATEST)) this.cut();
    if (this.sessionPieces === SESSION_PIECES) this.openNext();
  }

  /** Asks Gemini to be certain of what it heard so far. */
  private cut(): void {
    this.link?.session?.cut();
    this.cutAt = this.owed.length;
    this.pieces = 0;
    this.loudness = 0;
    clearTimeout(this.cutTimer);
    this.cutTimer = setTimeout(() => {
      // It had nothing to be certain of.
      this.settle();
    }, CERTAIN_WITHIN_MS);
  }

  /** Gemini has said what it can of the sound up to the last cut. */
  private settle(): void {
    clearTimeout(this.cutTimer);
    this.owed =
      this.cutAt === undefined
        ? this.owed.slice(-SAID_SINCE)
        : this.owed.slice(this.cutAt);
    this.cutAt = undefined;
    if (this.link !== undefined) delete this.link.beganAt;
    this.release();
  }

  private release(): void {
    const { waiting } = this;
    this.waiting = [];
    for (const wake of waiting) wake();
  }

  /** Lets a session hear from here on, and what is owed from before. */
  private takeOver(link: Link): void {
    this.link = link;
    this.cutAt = undefined;
    this.pieces = 0;
    this.loudness = 0;
    this.sessionPieces = 0;
    clearTimeout(this.cutTimer);
    for (const pcm of this.owed) link.session?.send(pcm);
  }

  private async openLink(): Promise<Link | undefined> {
    const access = await this.options.requestAccess();
    // Left while the token was on its way.
    if (this.isStopped) return undefined;
    if (access.kind === 'fake') {
      this.playCannedLines();
      return undefined;
    }
    if (access.kind !== 'transcribe') {
      throw new Error('The backend opened a translation instead.');
    }
    const link: Link = { isLost: false };
    const { words } = this.options;
    link.session = await openTranscription(access, {
      onDraft: (text) => {
        if (link !== this.link) return;
        if (text.trim() !== '') link.beganAt ??= Date.now();
        words.sketch(text);
      },
      onCertain: (text) => {
        if (link !== this.link) {
          if (link === this.retiring) {
            words.add(text, link.beganAt ?? Date.now());
          }
          return;
        }
        words.add(text, link.beganAt ?? Date.now());
        words.sketch('');
        if (this.cutAt === undefined) {
          this.pieces = 0;
          this.loudness = 0;
        }
        this.settle();
      },
      onEnding: () => {
        if (link === this.link) this.openNext();
      },
      onLost: () => {
        link.isLost = true;
        this.lose(link);
      },
    });
    return link;
  }

  /** Opens the session that takes over before Gemini ends this one. */
  private openNext(): void {
    if (this.isOpeningNext || this.isStopped) return;
    this.isOpeningNext = true;
    const before = this.link;
    this.openLink()
      .then(
        (link) => {
          // This one was lost meanwhile, and another is on its way.
          const isLate = this.isStopped || this.link !== before;
          if (link === undefined || link.isLost || isLate) {
            link?.session?.close();
          } else this.handOver(link);
        },
        (error: unknown) => {
          // This one still hears; when it ends, the usual way back begins.
          console.warn('The next session did not open:', error);
        },
      )
      .finally(() => {
        this.isOpeningNext = false;
      });
  }

  /** From here on the next session hears; this one finishes its words. */
  private handOver(next: Link): void {
    const { link } = this;
    link?.session?.cut();
    this.retiring = link;
    setTimeout(() => {
      link?.session?.close();
      if (this.retiring === link) this.retiring = undefined;
    }, CERTAIN_WITHIN_MS);
    this.owed = [];
    this.takeOver(next);
  }

  private lose(link: Link): void {
    if (this.link !== link || this.isStopped) return;
    this.link = undefined;
    clearTimeout(this.cutTimer);
    this.cutAt = undefined;
    this.release();
    this.options.words.sketch('');
    const beganAt = link.beganAt ?? Date.now();
    this.options.onStatus('reconnecting');
    this.connecting = this.connect(RETRY_DELAYS_MS, beganAt);
  }

  /** Opens a session, trying again after each of the delays. */
  private async connect(
    delays: readonly number[],
    beganAt?: number,
  ): Promise<void> {
    let lastError: unknown;
    for (const delay of delays) {
      if (delay > 0) await wait(delay);
      if (this.isStopped) return;
      try {
        if (await this.openFirst(beganAt)) return;
      } catch (error) {
        lastError = error;
      }
    }
    this.giveUp('failed', lastError);
  }

  /** Opens a session to hear from now on; gives whether there is no need to try again. */
  private async openFirst(beganAt?: number): Promise<boolean> {
    const link = await this.openLink();
    if (this.hasStopped()) {
      link?.session?.close();
      return true;
    }
    if (link?.isLost) return false;
    if (link !== undefined) {
      if (beganAt !== undefined) link.beganAt = beganAt;
      this.takeOver(link);
    }
    this.options.onStatus('live');
    return true;
  }

  /** Read after an await, when it may have changed. */
  private hasStopped(): boolean {
    return this.isStopped;
  }

  /** A Meeting for trying the app out, which needs no microphone. */
  private playCannedLines(): void {
    const left: string[] = [...CANNED_LINES];
    const { words } = this.options;
    this.cannedTimer = setInterval(() => {
      const line = left.shift();
      if (line === undefined) {
        clearInterval(this.cannedTimer);
        return;
      }
      words.add(line, Date.now());
      words.sketch(left[0]?.slice(0, 20) ?? '');
    }, CANNED_LINE_MS);
  }

  private giveUp(status: InterpreterStatus, error: unknown): void {
    if (this.isStopped) return;
    console.warn('Listening stopped:', error);
    this.stop();
    this.options.onStatus(status);
  }
}
