import { z } from 'zod';
import { reportStatusSchema } from './conversation-report.ts';

/**
 * The languages a customer may speak: the code the translation model takes,
 * the name the Member reads, and in the language itself its own name, what the
 * screen says while it listens, what the button to begin and to end a turn
 * says, and how to ask for the customer's consent.
 */
export const MEETING_LANGUAGES = [
  {
    code: 'en',
    name: 'Tiếng Anh',
    native: 'English',
    listening: 'Listening…',
    talk: 'Tap to speak',
    done: 'Tap when you finish',
    consent:
      'May I use an AI interpreter for our meeting? It sends our voices to Google to translate them, and keeps a written record.',
  },
  {
    code: 'ja',
    name: 'Tiếng Nhật',
    native: '日本語',
    listening: '聞いています…',
    talk: 'タップして話す',
    done: '話し終わったらタップ',
    consent:
      'この打ち合わせでAI通訳を使ってもよろしいでしょうか。音声は翻訳のためGoogleに送られ、文字の記録が残ります。',
  },
  {
    code: 'ko',
    name: 'Tiếng Hàn',
    native: '한국어',
    listening: '듣고 있어요…',
    talk: '눌러서 말하기',
    done: '말이 끝나면 누르세요',
    consent:
      '이 회의에서 AI 통역을 사용해도 될까요? 음성은 번역을 위해 Google로 전송되고, 글로 된 기록이 남습니다.',
  },
  {
    code: 'zh-Hans',
    name: 'Tiếng Trung (giản thể)',
    native: '中文',
    listening: '正在聆听…',
    talk: '点击说话',
    done: '说完请点击',
    consent:
      '这次会议可以使用AI翻译吗？语音会发送给谷歌进行翻译，并保留文字记录。',
  },
  {
    code: 'fr',
    name: 'Tiếng Pháp',
    native: 'Français',
    listening: 'Je vous écoute…',
    talk: 'Touchez pour parler',
    done: 'Touchez quand vous avez fini',
    consent:
      'Puis-je utiliser un interprète IA pour notre réunion ? Il envoie nos voix à Google pour les traduire et garde une trace écrite.',
  },
  {
    code: 'de',
    name: 'Tiếng Đức',
    native: 'Deutsch',
    listening: 'Ich höre zu…',
    talk: 'Zum Sprechen tippen',
    done: 'Tippen, wenn Sie fertig sind',
    consent:
      'Darf ich für unser Gespräch einen KI-Dolmetscher verwenden? Er sendet unsere Stimmen zur Übersetzung an Google und speichert ein schriftliches Protokoll.',
  },
  {
    code: 'es',
    name: 'Tiếng Tây Ban Nha',
    native: 'Español',
    listening: 'Escuchando…',
    talk: 'Toque para hablar',
    done: 'Toque al terminar',
    consent:
      '¿Puedo usar un intérprete de IA en nuestra reunión? Envía nuestras voces a Google para traducirlas y guarda un registro escrito.',
  },
] as const;

export const meetingLanguageSchema = z.enum(
  MEETING_LANGUAGES.map(({ code }) => code),
);

export type MeetingLanguage = z.infer<typeof meetingLanguageSchema>;

/** What is known of one of the languages. */
export function meetingLanguage(code: MeetingLanguage) {
  return (
    MEETING_LANGUAGES.find((language) => language.code === code) ??
    MEETING_LANGUAGES[0]
  );
}

/**
 * What a Meeting is for: to understand each other now, turn by turn, or to
 * keep what was said and what to do about it.
 */
export const meetingKindSchema = z.enum(['interpret', 'notes']);

export type MeetingKind = z.infer<typeof meetingKindSchema>;

/** How much a Meeting may hold, in characters unless it says otherwise. */
export const MEETING_LIMITS = {
  title: 120,
  /** Who they meet and what about. */
  context: 1000,
  /** Names and terms the interpreter must keep or translate one way. */
  terms: 1000,
  /** What the Member writes down during the Meeting. */
  notes: 5000,
  /** One side of a line: the original or the translation. */
  line: 4000,
  /** How many lines one request saves. */
  linesAtOnce: 50,
  /** How many lines one Meeting keeps. */
  lines: 3000,
  question: 300,
} as const;

/** Who spoke: the Member's side, in Vietnamese, or the customer's. */
export const meetingSpeakerSchema = z.enum(['me', 'them']);

export type MeetingSpeaker = z.infer<typeof meetingSpeakerSchema>;

/** One thing said in a Meeting, with its translation. */
export const meetingLineSchema = z.object({
  /** Made by the browser, so a line that grows is saved over itself. */
  id: z.uuid(),
  speaker: meetingSpeakerSchema,
  original: z.string().max(MEETING_LIMITS.line),
  translated: z.string().max(MEETING_LIMITS.line),
  startedAt: z.iso.datetime(),
});

export type MeetingLine = z.infer<typeof meetingLineSchema>;

/** Something the minutes say, and the line of the Meeting it comes from. */
const minutesPointSchema = z.object({
  text: z.string().min(1),
  lineId: z.string().nullable(),
});

export type MinutesPoint = z.infer<typeof minutesPointSchema>;

/** Something to do after the Meeting. */
export const meetingTaskSchema = minutesPointSchema.extend({
  id: z.string().min(1),
  /** Who does it; null when nobody said. */
  owner: z.string().min(1).nullable(),
  /** By when, as it was said; null when nobody said. */
  due: z.string().min(1).nullable(),
});

export type MeetingTask = z.infer<typeof meetingTaskSchema>;

/** What a model wrote of a Meeting: in Vietnamese, but for the email. */
export const minutesSchema = z.object({
  summary: z.string(),
  keyPoints: z.array(minutesPointSchema),
  decisions: z.array(minutesPointSchema),
  tasks: z.array(meetingTaskSchema),
  openQuestions: z.array(minutesPointSchema),
  /** A follow-up to the customer, in their language; null when there is nothing to send. */
  email: z.object({ subject: z.string(), body: z.string() }).nullable(),
});

export type Minutes = z.infer<typeof minutesSchema>;

export const meetingSummarySchema = z.object({
  id: z.uuid(),
  kind: meetingKindSchema,
  title: z.string().min(1),
  language: meetingLanguageSchema,
  createdAt: z.iso.datetime(),
  /** Null while the Meeting goes on. */
  endedAt: z.iso.datetime().nullable(),
  minutesStatus: reportStatusSchema.nullable(),
  /** How many tasks of its minutes are not ticked off. */
  openTasks: z.number().int().nonnegative(),
});

export type MeetingSummary = z.infer<typeof meetingSummarySchema>;

/**
 * What interprets: nothing on this server, canned lines for trying the app
 * out, or Gemini.
 */
export const interpreterKindSchema = z.enum(['off', 'fake', 'google']);

export type InterpreterKind = z.infer<typeof interpreterKindSchema>;

/** Body of the response that lists the Member's Meetings, newest first. */
export const meetingListSchema = z.object({
  interpreter: interpreterKindSchema,
  meetings: z.array(meetingSummarySchema),
});

export type MeetingList = z.infer<typeof meetingListSchema>;

/** One Meeting with everything said in it, in the order it was said. */
export const meetingDetailSchema = meetingSummarySchema.extend({
  context: z.string(),
  terms: z.string(),
  notes: z.string(),
  lines: z.array(meetingLineSchema),
  /** Null until they are ready. */
  minutes: minutesSchema.nullable(),
  /** The ids of the tasks the Member ticked off. */
  doneTasks: z.array(z.string()),
});

export type MeetingDetail = z.infer<typeof meetingDetailSchema>;

/** Body of a request to prepare a Meeting. */
export const createMeetingRequestSchema = z.object({
  kind: meetingKindSchema.default('notes'),
  title: z.string().trim().min(1).max(MEETING_LIMITS.title),
  language: meetingLanguageSchema,
  context: z.string().trim().max(MEETING_LIMITS.context).default(''),
  terms: z.string().trim().max(MEETING_LIMITS.terms).default(''),
});

export type CreateMeetingRequest = z.infer<typeof createMeetingRequestSchema>;

/** Body of a request to save lines: new ones, and ones that grew. */
export const saveLinesRequestSchema = z.object({
  lines: z.array(meetingLineSchema).min(1).max(MEETING_LIMITS.linesAtOnce),
});

export type SaveLinesRequest = z.infer<typeof saveLinesRequestSchema>;

/** Body of a request to save what the Member wrote down. */
export const saveNotesRequestSchema = z.object({
  notes: z.string().max(MEETING_LIMITS.notes),
});

export type SaveNotesRequest = z.infer<typeof saveNotesRequestSchema>;

export const tickTaskRequestSchema = z.object({ done: z.boolean() });

export type TickTaskRequest = z.infer<typeof tickTaskRequestSchema>;

export const askMeetingRequestSchema = z.object({
  question: z.string().trim().min(1).max(MEETING_LIMITS.question),
});

export type AskMeetingRequest = z.infer<typeof askMeetingRequestSchema>;

export const askMeetingResponseSchema = z.object({
  answer: z.string().min(1),
});

export type AskMeetingResponse = z.infer<typeof askMeetingResponseSchema>;

/**
 * What the browser opens the interpreter with. Each token opens one
 * translation session, once, with settings the backend fixed.
 */
export const interpreterAccessSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('fake') }),
  z.object({
    kind: z.literal('google'),
    model: z.string().min(1),
    /** Translates into the customer's language. */
    toThem: z.string().min(1),
    /** Translates into Vietnamese. */
    toMe: z.string().min(1),
  }),
]);

export type InterpreterAccess = z.infer<typeof interpreterAccessSchema>;
