import type { InterpreterAccess } from '@open-lang/shared';
import { openLiveSocket } from './live-socket';

export interface TranscriptionEvents {
  /** All of what is being said, as it is understood by now. */
  readonly onDraft: (text: string) => void;
  /** What was said since the last time this was told, for certain. */
  readonly onCertain: (text: string) => void;
  /** Someone began to speak, this many seconds into the sound it got. */
  readonly onSpeech: (at: number) => void;
  /** They ceased to; whatever is certain of it was told before. */
  readonly onSilence: (at: number) => void;
  /** Gemini will soon end the session. */
  readonly onEnding: () => void;
  /** The session ended without being closed here. */
  readonly onLost: () => void;
}

export interface TranscriptionSession {
  readonly send: (pcm: Uint8Array) => void;
  /** Asks for certainty about what was sent so far; more may follow. */
  readonly cut: () => void;
  readonly close: () => void;
}

/** Opens one session, which writes down everything it hears. */
export async function openTranscription(
  access: Extract<InterpreterAccess, { kind: 'transcribe' }>,
  events: TranscriptionEvents,
): Promise<TranscriptionSession> {
  const { send, endAudio, close } = await openLiveSocket(access, {
    onContent: ({ interimInputTranscription, inputTranscription }) => {
      if (interimInputTranscription !== undefined) {
        events.onDraft(interimInputTranscription.text);
      }
      if (inputTranscription !== undefined) {
        events.onCertain(inputTranscription.text);
      }
    },
    onActivity: ({ type, audioOffset }) => {
      if (type === 'ACTIVITY_START') events.onSpeech(audioOffset);
      else events.onSilence(audioOffset);
    },
    onEnding: events.onEnding,
    onLost: events.onLost,
  });
  return { send, cut: endAudio, close };
}
