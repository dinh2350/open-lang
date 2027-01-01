import { openLiveSocket } from './live-socket';
import { silentPcm } from './pcm';
import { isSameLanguage, StrayWords, type Verdict } from './stray-words';

/**
 * The model hears about two seconds behind, and translates the last words only
 * once it hears on. This much silence, sent at once, brings them out; its own
 * sign for the end of the audio does not.
 */
const SILENCE_SECONDS = 3;

export interface TranslationEvents {
  /**
   * Whether the session hears only who it translates, so nothing it says can
   * be a stray word.
   */
  readonly isTurn: () => boolean;
  /** A piece of what was said, and the language it was in. */
  readonly onHeard: (text: string, language: string) => void;
  readonly onTranslated: (text: string) => void;
  /** A piece of the spoken translation, as base64 PCM. */
  readonly onVoice: (base64: string) => void;
  /** The session ended, or is about to, without being closed here. */
  readonly onLost: () => void;
}

export interface TranslationSession {
  readonly send: (pcm: Uint8Array) => void;
  /** Says that nobody speaks any more, so the last words are translated now. */
  readonly finish: () => void;
  readonly close: () => void;
}

/** A translation comes at most this long before the words it translates. */
const EARLY_BY_MS = 1500;

/** Keeps what came early until the words it translates are heard. */
class EarlyWords {
  private held: { readonly at: number; readonly deliver: () => void }[] = [];

  /** Delivers what is owed, keeps what is early, and drops what strays. */
  pass(verdict: Verdict, deliver: () => void): void {
    if (verdict === 'owed') deliver();
    if (verdict === 'early') this.held.push({ at: Date.now(), deliver });
  }

  /** The words were heard: what came just before them was their translation. */
  release(): void {
    const { held } = this;
    this.held = [];
    for (const { at, deliver } of held) {
      if (Date.now() - at <= EARLY_BY_MS) deliver();
    }
  }
}

/**
 * Opens one session, which translates everything it hears into `target`. Its
 * stray words are dropped, with their voice.
 */
export async function openTranslation(
  {
    token,
    model,
    target,
    customer,
  }: {
    readonly token: string;
    readonly model: string;
    readonly target: string;
    /** The customer's language. */
    readonly customer: string;
  },
  events: TranslationEvents,
): Promise<TranslationSession> {
  const stray = new StrayWords(target, customer);
  const early = new EarlyWords();
  const verdictOf = (): Verdict => (events.isTurn() ? 'owed' : stray.verdict);

  const socket = await openLiveSocket(
    { token, model },
    {
      onContent: ({ inputTranscription, outputTranscription, modelTurn }) => {
        if (inputTranscription !== undefined) {
          const { text, languageCode } = inputTranscription;
          const language = stray.hear(text, languageCode);
          if (text !== '') {
            events.onHeard(text, language);
            if (!isSameLanguage(language, target)) early.release();
          }
        }
        const translated = outputTranscription?.text ?? '';
        if (translated !== '') {
          stray.judge(translated);
          early.pass(verdictOf(), () => {
            events.onTranslated(translated);
          });
        }
        for (const { inlineData } of modelTurn?.parts ?? []) {
          if (inlineData === undefined) continue;
          early.pass(verdictOf(), () => {
            events.onVoice(inlineData.data);
          });
        }
      },
      onEnding: () => {
        socket.close();
        events.onLost();
      },
      onLost: events.onLost,
    },
  );
  return {
    send: socket.send,
    finish: () => {
      socket.send(silentPcm(SILENCE_SECONDS));
    },
    close: socket.close,
  };
}
