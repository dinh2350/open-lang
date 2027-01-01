import type { InterpreterAccess } from '@open-lang/shared';
import type { HeardWords } from './heard-words';
import type { InterpreterStatus } from './interpreter';
import type { MicLevel } from './mic-level';
import { openMicrophone } from './microphone';
import { HEARD_RATE, loudnessOf } from './pcm';
import {
  openTranscription,
  type TranscriptionSession,
} from './transcription-session';

/** One second of the sound that is sent, in bytes. */
const SECOND = HEARD_RATE * 2;

/**
 * Gemini is certain of what was said only after a pause. In a talk without
 * one it is asked: at the first breath after a while, or at the latest after a
 * longer one. The longer it is left, the more it may leave out.
 */
const CUT_AFTER_S = 20;
const CUT_AT_LATEST_S = 45;

/** A moment is quiet when it is this much softer than the talk around it. */
const QUIET = 0.6;

/** So many such moments in a row are a breath between words, not a letter. */
const BREATH = 3;

/**
 * Gemini ends a session after 10 minutes, and towards its end it may drop what
 * was said, so the next one takes over long before. If it cannot open, it is
 * tried again after a while.
 */
const SESSION_S = 5 * 60;
const RENEW_AGAIN_S = 30;

/** How much sound is kept for when the connection is back. */
const MOST_OWED_S = 120;

/** What goes before the moment Gemini notices that someone speaks. */
const LEAD_S = 1;

/** A sign that Gemini took in everything may be this much short of it. */
const NEARLY_S = 0.5;

/** How long Gemini may take to be certain once it is asked. */
const CERTAIN_WITHIN_MS = 4000;

/** How long it may take until words that were just said show up. */
const JUST_SAID_MS = 1500;

/** How often the end asks for the last words. */
const MOST_LOOKS = 3;

/** A draft of fewer words may be a noise, and no words are missing then. */
const SOME_WORDS = 3;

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

/** One session, and where it is with what it hears. */
interface Link {
  session?: TranscriptionSession;
  isLost: boolean;
  /** How many seconds of sound it got. */
  sent: number;
  /** When the words it is not certain of yet began to be said. */
  beganAt?: number;
  isSpeaking: boolean;
  draft: string;
  /** Whether what is owed was already dropped by a session before. */
  isSecondTry: boolean;
  /** When to open the next session, in seconds of sound. */
  renewAt: number;
}

const newLink = (): Link => ({
  isLost: false,
  sent: 0,
  isSpeaking: false,
  draft: '',
  isSecondTry: false,
  renewAt: SESSION_S,
});

const secondsOf = (pcm: Uint8Array) => pcm.length / SECOND;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Listens to a Meeting with one microphone and writes down what is said,
 * however long it takes: sound is kept until Gemini is certain of it, and is
 * sent again when the connection was lost. The sound itself is stored nowhere.
 */
export class Listener {
  private readonly audio = new AudioContext();
  private link: Link | undefined;
  /** The session that takes over at the next pause, once it is open. */
  private next: Link | undefined;
  private isOpeningNext = false;
  /** The sound Gemini is not certain of yet, sent or waiting to be. */
  private owed: Uint8Array[] = [];
  /** How much was said since the last cut, and how loud in all. */
  private spoken = 0;
  private pieces = 0;
  private loudness = 0;
  /** How many quiet moments there were in a row just now. */
  private quiet = 0;
  private connecting: Promise<void> | undefined;
  private closeMicrophone: (() => void) | undefined;
  private lookTimer: ReturnType<typeof setInterval> | undefined;
  private cannedTimer: ReturnType<typeof setInterval> | undefined;
  /** Looks at the microphone since it last gave sound. */
  private looks = 0;
  /** Who waits for Gemini to be done with the sound up to a second. */
  private waiting: { readonly until: number; readonly wake: () => void }[] = [];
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
    for (let look = 0; look < MOST_LOOKS; look += 1) {
      if (await this.catchUp()) break;
    }
    this.stop();
  }

  /**
   * Has Gemini be certain of all that was said until now; gives whether it is,
   * or whether nothing is being said.
   */
  async catchUp(): Promise<boolean> {
    const { link } = this;
    if (this.isStopped || link === undefined) return true;
    const { isSpeaking } = link;
    const done = new Promise<true>((resolve) => {
      this.waiting.push({
        until: link.sent - NEARLY_S,
        wake: () => {
          resolve(true);
        },
      });
    });
    this.cut();
    const isDone = await Promise.race([
      done,
      // In a silence, unless something was said only just now.
      wait(isSpeaking ? CERTAIN_WITHIN_MS : JUST_SAID_MS).then(() => false),
    ]);
    return isDone || !link.isSpeaking;
  }

  /** Closes everything at once. */
  stop(): void {
    if (this.isStopped) return;
    this.isStopped = true;
    clearInterval(this.cannedTimer);
    this.stopListening();
    this.link?.session?.close();
    this.next?.session?.close();
    this.options.words.sketch('');
    this.release(Number.POSITIVE_INFINITY);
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
    this.keepLast(MOST_OWED_S);
    const { link } = this;
    if (link === undefined) return;
    this.send(link, pcm);
    if (link.isSpeaking) this.listenForBreath(loudness, secondsOf(pcm));
    if (link.sent >= link.renewAt) this.openNext();
  }

  private send(link: Link, pcm: Uint8Array): void {
    link.session?.send(pcm);
    link.sent += secondsOf(pcm);
  }

  /** In a talk without pauses, finds the moment to ask for certainty. */
  private listenForBreath(loudness: number, seconds: number): void {
    this.spoken += seconds;
    this.pieces += 1;
    this.loudness += loudness;
    const isQuiet = loudness < (this.loudness / this.pieces) * QUIET;
    this.quiet = isQuiet ? this.quiet + 1 : 0;
    // When the next session waits, any breath will do to hand over.
    const isEnough = this.spoken >= CUT_AFTER_S || this.next !== undefined;
    const isBreath = this.quiet >= BREATH && isEnough;
    if (isBreath || this.spoken >= CUT_AT_LATEST_S) this.cut();
  }

  /** Asks Gemini to be certain of what it heard so far. */
  private cut(): void {
    this.link?.session?.cut();
    this.startCount();
  }

  private startCount(): void {
    this.spoken = 0;
    this.pieces = 0;
    this.loudness = 0;
    this.quiet = 0;
  }

  /** Keeps only the end of what is owed, this many seconds of it or a bit more. */
  private keepLast(seconds: number): void {
    let kept = 0;
    let from = this.owed.length;
    while (from > 0 && kept < seconds - 0.001) {
      from -= 1;
      kept += (this.owed[from]?.length ?? 0) / SECOND;
    }
    if (from > 0) this.owed.splice(0, from);
  }

  /** Someone began to speak: the silence before is not worth sending again. */
  private onSpeech(link: Link, at: number): void {
    link.isSpeaking = true;
    link.beganAt ??= Date.now();
    this.keepLast(link.sent - at + LEAD_S);
  }

  /** They ceased to, and Gemini has told what it is certain of. */
  private onSilence(link: Link, at: number): void {
    const words = link.draft.split(/\s+/).length;
    if (link.draft !== '' && words >= SOME_WORDS && !link.isSecondTry) {
      // It heard words and told none: another session may do better.
      console.warn('Gemini dropped what was said; it is sent again.');
      link.session?.close();
      this.lose(link, true);
      return;
    }
    link.isSpeaking = false;
    link.isSecondTry = false;
    link.draft = '';
    delete link.beganAt;
    this.options.words.sketch('');
    this.keepLast(link.sent - at);
    this.startCount();
    this.release(at);
    this.handOver();
  }

  private release(at: number): void {
    const { waiting } = this;
    this.waiting = waiting.filter(({ until }) => until > at);
    for (const { until, wake } of waiting) if (until <= at) wake();
  }

  /** Lets a session hear from here on, and what is owed from before. */
  private takeOver(link: Link): void {
    this.link = link;
    this.startCount();
    for (const pcm of this.owed) this.send(link, pcm);
  }

  /** Between two sentences the next session takes over, if it is there. */
  private handOver(): void {
    const { link, next } = this;
    if (next === undefined || link?.isSpeaking) return;
    link?.session?.close();
    this.next = undefined;
    this.takeOver(next);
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
    const link = newLink();
    const { words } = this.options;
    const isCurrent = () => link === this.link;
    link.session = await openTranscription(access, {
      onDraft: (text) => {
        if (!isCurrent()) return;
        link.draft = text.trim();
        words.sketch(text);
      },
      onCertain: (text) => {
        if (!isCurrent()) return;
        words.add(text, link.beganAt ?? Date.now());
        words.sketch('');
        link.draft = '';
      },
      onSpeech: (at) => {
        if (isCurrent()) this.onSpeech(link, at);
      },
      onSilence: (at) => {
        if (isCurrent()) this.onSilence(link, at);
      },
      onEnding: () => {
        if (isCurrent()) this.openNext();
      },
      onLost: () => {
        link.isLost = true;
        if (this.next === link) this.next = undefined;
        if (isCurrent()) this.lose(link, false);
      },
    });
    return link;
  }

  /** Opens the session that takes over before Gemini ends this one. */
  private openNext(): void {
    const { link } = this;
    if (link === undefined || this.isOpeningNext || this.next !== undefined) {
      return;
    }
    this.isOpeningNext = true;
    link.renewAt = link.sent + RENEW_AGAIN_S;
    this.openLink()
      .then(
        (next) => {
          // This one was lost meanwhile, and another is on its way.
          const isLate = this.isStopped || this.link !== link;
          if (isLate || next?.isLost) {
            next?.session?.close();
            return;
          }
          this.next = next;
          if (link.isSpeaking) return;
          this.keepLast(LEAD_S);
          this.handOver();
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

  /** What is owed goes to another session: the next one, or a new one. */
  private lose(link: Link, isSecondTry: boolean): void {
    if (this.isStopped) return;
    this.link = undefined;
    this.options.words.sketch('');
    const state = { beganAt: link.beganAt ?? Date.now(), isSecondTry };
    const { next } = this;
    if (next !== undefined) {
      this.next = undefined;
      this.takeOver(Object.assign(next, state));
      return;
    }
    this.options.onStatus('reconnecting');
    this.connecting = this.connect(RETRY_DELAYS_MS, state);
  }

  /** Opens a session, trying again after each of the delays. */
  private async connect(
    delays: readonly number[],
    state?: Partial<Link>,
  ): Promise<void> {
    let lastError: unknown;
    for (const delay of delays) {
      if (delay > 0) await wait(delay);
      if (this.isStopped) return;
      try {
        if (await this.openFirst(state)) return;
      } catch (error) {
        lastError = error;
      }
    }
    this.giveUp('failed', lastError);
  }

  /** Opens a session to hear from now on; gives whether there is no need to try again. */
  private async openFirst(state?: Partial<Link>): Promise<boolean> {
    const link = await this.openLink();
    if (this.hasStopped()) {
      link?.session?.close();
      return true;
    }
    if (link?.isLost) return false;
    if (link !== undefined) this.takeOver(Object.assign(link, state));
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
