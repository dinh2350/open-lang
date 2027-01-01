import { z } from 'zod';
import { HEARD_RATE, silentPcm, toBase64 } from './pcm';
import { isSameLanguage, StrayWords, type Verdict } from './stray-words';

/** Gemini's Live API, for a session whose settings a token fixes. */
const ENDPOINT =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

/** A session that is not ready by then is not coming. */
const READY_WITHIN_MS = 15_000;

/**
 * The model hears about two seconds behind, and translates the last words only
 * once it hears on. This much silence, sent at once, brings them out; its own
 * sign for the end of the audio does not.
 */
const SILENCE_SECONDS = 3;

const transcriptionSchema = z
  .object({ text: z.string().default(''), languageCode: z.string().optional() })
  .optional();

/** The parts of a Live API message that the app reads. */
const messageSchema = z.object({
  setupComplete: z.unknown().optional(),
  goAway: z.unknown().optional(),
  serverContent: z
    .object({
      inputTranscription: transcriptionSchema,
      outputTranscription: transcriptionSchema,
      modelTurn: z
        .object({
          parts: z
            .array(
              z.object({
                inlineData: z.object({ data: z.string() }).optional(),
              }),
            )
            .default([]),
        })
        .optional(),
    })
    .optional(),
});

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
export function openTranslation(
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
  const socket = new WebSocket(
    `${ENDPOINT}?access_token=${encodeURIComponent(token)}`,
  );
  // Blobs are read later, each in its own time; buffers keep their order.
  socket.binaryType = 'arraybuffer';
  const decoder = new TextDecoder();
  let isOver = false;
  const stray = new StrayWords(target, customer);
  const early = new EarlyWords();

  const end = () => {
    isOver = true;
    socket.close();
  };
  const sendInput = (realtimeInput: object) => {
    if (!isOver && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ realtimeInput }));
    }
  };
  const session: TranslationSession = {
    send: (pcm) => {
      sendInput({
        audio: {
          data: toBase64(pcm),
          mimeType: `audio/pcm;rate=${String(HEARD_RATE)}`,
        },
      });
    },
    finish: () => {
      session.send(silentPcm(SILENCE_SECONDS));
    },
    close: end,
  };

  const verdictOf = (): Verdict => (events.isTurn() ? 'owed' : stray.verdict);

  return new Promise((resolve, reject) => {
    let isReady = false;
    const lose = () => {
      if (isOver) return;
      clearTimeout(timer);
      end();
      if (isReady) events.onLost();
      else reject(new Error('The translation session did not open.'));
    };
    const timer = setTimeout(lose, READY_WITHIN_MS);

    socket.onopen = () => {
      socket.send(JSON.stringify({ setup: { model: `models/${model}` } }));
    };
    socket.onclose = lose;
    socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      if (isOver) return;
      const read = messageSchema.safeParse(
        JSON.parse(typeof data === 'string' ? data : decoder.decode(data)),
      );
      // A message of a shape the app does not know says nothing it needs.
      if (!read.success) return;
      const message = read.data;
      if (message.setupComplete !== undefined) {
        clearTimeout(timer);
        isReady = true;
        resolve(session);
      }
      const content = message.serverContent;
      const heard = content?.inputTranscription;
      if (heard !== undefined) {
        const language = stray.hear(heard.text, heard.languageCode);
        if (heard.text !== '') {
          events.onHeard(heard.text, language);
          if (!isSameLanguage(language, target)) early.release();
        }
      }
      const translated = content?.outputTranscription?.text ?? '';
      if (translated !== '') {
        stray.judge(translated);
        early.pass(verdictOf(), () => {
          events.onTranslated(translated);
        });
      }
      for (const { inlineData } of content?.modelTurn?.parts ?? []) {
        if (inlineData === undefined) continue;
        early.pass(verdictOf(), () => {
          events.onVoice(inlineData.data);
        });
      }
      if (message.goAway !== undefined) lose();
    };
  });
}
