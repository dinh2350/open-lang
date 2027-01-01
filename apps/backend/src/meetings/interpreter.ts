import {
  type CreateAuthTokenParameters,
  GoogleGenAI,
  type LiveConnectConstraints,
  Modality,
} from '@google/genai';
import {
  type CreateMeetingRequest,
  type InterpreterAccess,
  type InterpreterKind,
  meetingLanguage,
  type MeetingLanguage,
} from '@open-lang/shared';
import { ServiceUnavailableException } from '@nestjs/common';
import type { BackendEnv } from '../config/env.schema.js';

/** The injection token of the configured Interpreter. */
export const INTERPRETER = Symbol('INTERPRETER');

/** What the interpreter is told of a Meeting before it starts. */
export interface MeetingBrief extends Pick<
  CreateMeetingRequest,
  'context' | 'terms'
> {
  readonly language: MeetingLanguage;
}

/** Lets a browser open the interpreter. */
export interface Interpreter {
  readonly kind: InterpreterKind;
  access(brief: MeetingBrief): Promise<InterpreterAccess>;
  /** To only write down what is said, in any language. */
  listen(): Promise<InterpreterAccess>;
}

const MODEL = 'gemini-4-live-translate';

const LISTENING_MODEL = 'gemini-transcribe-live-1';

/**
 * One calm voice for every speaker. Left unset, the model copies the voice of
 * whoever speaks, which nobody in the room agreed to.
 */
const VOICE = 'Kore';

/** How long a token may wait for the browser to open its session. */
const OPEN_WITHIN_MS = 2 * 60_000;

/** A session lasts at most 60 minutes; the token outlives it a little. */
const SESSION_MS = 65 * 60_000;

/** The part of the Google Gen AI SDK client that makes tokens. */
export interface TokenClient {
  authTokens: {
    create(params: CreateAuthTokenParameters): PromiseLike<{ name?: string }>;
  };
}

/** What guides the translation: the setting, and the words to keep. */
export function interpreterInstruction(
  { language, context, terms }: MeetingBrief,
  target: string,
): string {
  const lines = [
    `You interpret a business meeting between a Vietnamese speaker and a customer who speaks ${language}. Translate into ${target}.`,
    'Translate faithfully and politely. Keep every number, price, date and name exactly as it was said.',
  ];
  if (context !== '') lines.push(`About the meeting: ${context}`);
  if (terms !== '') lines.push(`Names and terms to get right: ${terms}`);
  return lines.join('\n');
}

/** Interprets with Gemini Live Translate, which the browser talks to itself. */
export class GoogleInterpreter implements Interpreter {
  readonly kind = 'google';

  constructor(private readonly client: TokenClient) {}

  /** A session translates one way, so each Meeting takes two. */
  async access(brief: MeetingBrief): Promise<InterpreterAccess> {
    const [toThem, toMe] = await Promise.all([
      this.translationToken(brief, meetingLanguage(brief.language).code),
      this.translationToken(brief, 'vi'),
    ]);
    return { kind: 'google', model: MODEL, toThem, toMe };
  }

  async listen(): Promise<InterpreterAccess> {
    const token = await this.token({
      model: LISTENING_MODEL,
      config: {
        responseModalities: [Modality.TEXT],
        // No language named: Vietnamese with English words in it stays so.
        inputAudioTranscription: { languageCodes: [] },
      },
    });
    return { kind: 'transcribe', model: LISTENING_MODEL, token };
  }

  private translationToken(
    brief: MeetingBrief,
    target: string,
  ): Promise<string> {
    return this.token({
      model: MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: interpreterInstruction(brief, target),
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } },
        },
        translationConfig: {
          targetLanguageCode: target,
          echoTargetLanguage: false,
        },
      },
    });
  }

  /** A token that opens one session, once, with these settings only. */
  private async token(
    liveConnectConstraints: LiveConnectConstraints,
  ): Promise<string> {
    const now = Date.now();
    const { name } = await this.client.authTokens.create({
      config: {
        uses: 1,
        newSessionExpireTime: new Date(now + OPEN_WITHIN_MS).toISOString(),
        expireTime: new Date(now + SESSION_MS).toISOString(),
        // Given here, the browser can change none of it.
        liveConnectConstraints,
      },
    });
    if (!name) throw new Error('Google returned a token without a name.');
    return name;
  }
}

/** Opens the canned interpreter in the browser: no key and no AI calls. */
export class FakeInterpreter implements Interpreter {
  readonly kind = 'fake';

  access(): Promise<InterpreterAccess> {
    return Promise.resolve({ kind: 'fake' });
  }

  listen(): Promise<InterpreterAccess> {
    return Promise.resolve({ kind: 'fake' });
  }
}

/** Stands in while Meetings are turned off on this server. */
export class NoInterpreter implements Interpreter {
  readonly kind = 'off';

  access(): Promise<InterpreterAccess> {
    return Promise.reject(
      new ServiceUnavailableException('Meetings are turned off.'),
    );
  }

  listen(): Promise<InterpreterAccess> {
    return this.access();
  }
}

/** The part of the environment that configures Meetings. */
export type MeetingEnv = Pick<
  BackendEnv,
  | 'MEETING_PROVIDER'
  | 'MEETING_MODEL'
  | 'MEETING_GOOGLE_API_KEY'
  | 'GOOGLE_API_KEY'
>;

/** The key Meetings use: their own, or else the one the lessons use. */
export function meetingKey(env: MeetingEnv): string | undefined {
  return env.MEETING_GOOGLE_API_KEY ?? env.GOOGLE_API_KEY;
}

/** Makes the Interpreter that `MEETING_PROVIDER` names. */
export function createInterpreter(env: MeetingEnv): Interpreter {
  switch (env.MEETING_PROVIDER) {
    case 'google':
      return new GoogleInterpreter(
        new GoogleGenAI({
          apiKey: meetingKey(env),
          // Tokens exist in this version of the API only.
          httpOptions: { apiVersion: 'v1beta' },
        }),
      );
    case 'fake':
      return new FakeInterpreter();
    case 'off':
      return new NoInterpreter();
  }
}
