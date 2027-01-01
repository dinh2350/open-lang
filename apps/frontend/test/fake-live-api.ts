import { vi } from 'vitest';

/** One session the page opened with Gemini, as the server sees it. */
export class LiveSocket {
  static readonly OPEN = 1;
  readyState = 0;
  binaryType = 'blob';
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: string | ArrayBuffer }) => void) | null = null;
  readonly received: Record<string, unknown>[] = [];

  constructor(readonly url: string) {}

  /** The token the page opened it with. */
  get token(): string | null {
    return new URL(this.url).searchParams.get('access_token');
  }

  get isClosed(): boolean {
    return this.readyState === 3;
  }

  send(data: string): void {
    this.received.push(JSON.parse(data) as Record<string, unknown>);
  }

  close(): void {
    this.readyState = 3;
  }

  accept(): void {
    this.readyState = LiveSocket.OPEN;
    this.onopen?.();
    this.say({ setupComplete: {} });
  }

  /** Sends a message as bytes, which is how Gemini does. */
  say(message: object): void {
    const { buffer } = new Uint8Array(Buffer.from(JSON.stringify(message)));
    this.onmessage?.({ data: buffer });
  }

  hears(text: string, languageCode: string): void {
    this.say({ serverContent: { inputTranscription: { text, languageCode } } });
  }

  /** Someone began to speak, so many seconds into the sound it got. */
  notices(at = this.got.sound / 10): void {
    this.activity('ACTIVITY_START', at);
  }

  /** They ceased to. */
  rests(at = this.got.sound / 10): void {
    this.activity('ACTIVITY_END', at);
  }

  private activity(type: string, at: number): void {
    this.say({ voiceActivity: { type, audioOffset: `${String(at)}s` } });
  }

  /** What it takes the words being said for, until it is certain. */
  drafts(text: string): void {
    this.say({ serverContent: { interimInputTranscription: { text } } });
  }

  /** How many pieces of sound it got, and how often it was asked for certainty. */
  get got(): { sound: number; cuts: number } {
    const inputs = this.received.flatMap(({ realtimeInput }) =>
      realtimeInput === undefined ? [] : [realtimeInput as object],
    );
    return {
      sound: inputs.filter((input) => 'audio' in input).length,
      cuts: inputs.filter((input) => 'audioStreamEnd' in input).length,
    };
  }

  translates(text: string, languageCode: string): void {
    this.say({
      serverContent: { outputTranscription: { text, languageCode } },
    });
  }

  speaks(data: string): void {
    this.say({
      serverContent: { modelTurn: { parts: [{ inlineData: { data } }] } },
    });
  }

  drop(): void {
    this.readyState = 3;
    this.onclose?.();
  }
}

/** Stands in for Gemini's Live API; gives the sessions opened so far. */
export function liveApi({ accepts = true } = {}): LiveSocket[] {
  const sockets: LiveSocket[] = [];
  class Socket extends LiveSocket {
    constructor(url: string) {
      super(url);
      sockets.push(this);
      queueMicrotask(() => {
        if (accepts) this.accept();
        else this.drop();
      });
    }
  }
  vi.stubGlobal('WebSocket', Socket);
  return sockets;
}
