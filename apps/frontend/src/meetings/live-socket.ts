import { z } from 'zod';
import { HEARD_RATE, toBase64 } from './pcm';

/** Gemini's Live API, for a session whose settings a token fixes. */
const ENDPOINT =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

/** A session that is not ready by then is not coming. */
const READY_WITHIN_MS = 15_000;

const transcriptionSchema = z
  .object({ text: z.string().default(''), languageCode: z.string().optional() })
  .optional();

const contentSchema = z.object({
  /** What was said, as far as it is understood by now. */
  interimInputTranscription: transcriptionSchema,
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
});

/** When someone began or ceased to speak, in seconds of the sound it got. */
const activitySchema = z.object({
  type: z.enum(['ACTIVITY_START', 'ACTIVITY_END']),
  audioOffset: z.string().transform(Number.parseFloat).pipe(z.number()),
});

export type LiveActivity = z.infer<typeof activitySchema>;

/** What Gemini says of what it heard. */
export type LiveContent = z.infer<typeof contentSchema>;

/** The parts of a Live API message that the app reads. */
const messageSchema = z.object({
  setupComplete: z.unknown().optional(),
  goAway: z.unknown().optional(),
  serverContent: contentSchema.optional(),
  voiceActivity: activitySchema.optional().catch(undefined),
});

export interface LiveEvents {
  readonly onContent: (content: LiveContent) => void;
  readonly onActivity?: (activity: LiveActivity) => void;
  /** Gemini will soon end the session. */
  readonly onEnding: () => void;
  /** The session ended without being closed here. */
  readonly onLost: () => void;
}

export interface LiveSocket {
  readonly send: (pcm: Uint8Array) => void;
  /** Says that the audio so far is all there is for now. */
  readonly endAudio: () => void;
  readonly close: () => void;
}

/** Opens one session with Gemini; gives it once it is ready to hear. */
export function openLiveSocket(
  { token, model }: { readonly token: string; readonly model: string },
  events: LiveEvents,
): Promise<LiveSocket> {
  const socket = new WebSocket(
    `${ENDPOINT}?access_token=${encodeURIComponent(token)}`,
  );
  // Blobs are read later, each in its own time; buffers keep their order.
  socket.binaryType = 'arraybuffer';
  const decoder = new TextDecoder();
  let isOver = false;

  const close = () => {
    isOver = true;
    socket.close();
  };
  const sendInput = (realtimeInput: object) => {
    if (!isOver && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ realtimeInput }));
    }
  };
  const session: LiveSocket = {
    send: (pcm) => {
      sendInput({
        audio: {
          data: toBase64(pcm),
          mimeType: `audio/pcm;rate=${String(HEARD_RATE)}`,
        },
      });
    },
    endAudio: () => {
      sendInput({ audioStreamEnd: true });
    },
    close,
  };

  return new Promise((resolve, reject) => {
    let isReady = false;
    const lose = () => {
      if (isOver) return;
      clearTimeout(timer);
      close();
      if (isReady) events.onLost();
      else reject(new Error('The session with Gemini did not open.'));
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
      const { setupComplete, serverContent, voiceActivity, goAway } = read.data;
      if (setupComplete !== undefined) {
        clearTimeout(timer);
        isReady = true;
        resolve(session);
      }
      if (serverContent !== undefined) events.onContent(serverContent);
      if (voiceActivity !== undefined) events.onActivity?.(voiceActivity);
      if (goAway !== undefined) events.onEnding();
    };
  });
}
