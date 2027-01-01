import {
  changeNote,
  conversationDetailSchema,
  conversationSummarySchema,
  findNote,
  lessonIdSchema,
  MAX_NOTES_PER_CONVERSATION,
  type ConversationDetail,
  type ConversationSummary,
  type Note,
  type NoteChanges,
  type NoteKey,
  type ReportStatus,
  type StoredNote,
  type TurnIngest,
  type User,
  type LessonMode,
} from '@open-lang/shared';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CatalogService } from '../catalog/catalog.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { LearnerService } from '../learner/learner.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { conversationDurationSeconds } from '../reports/fluency.js';
import {
  readStoredReport,
  type ReadableReport,
  type StoredReportContent,
} from '../reports/stored-report.js';
import { lessonStats } from './lesson-stats.js';

/** What a Conversation's summary is made of. */
const summarySelect = {
  roomName: true,
  createdAt: true,
  lessonId: true,
  turns: { select: { role: true, startedAt: true, endedAt: true } },
  // The content too: a ready Report whose content breaks the contract is shown as failed.
  report: { select: { status: true, content: true } },
  // Counted in the same query, so a list of Conversations does not ask once for each.
  _count: { select: { notes: true } },
} as const;

/** How the Agent's request to delete or change a Note ended. */
export type NoteChangeOutcome =
  'done' | 'not-found' | 'ambiguous' | 'collision' | 'invalid';

/** Whether Postgres refused a write because it breaks a unique key. */
function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** The fields of `after` that differ from `before`: all a change has to write. */
function changedFields(before: Note, after: Note): Partial<Note> {
  const changed: Partial<Note> = {};
  if (after.kind !== before.kind) changed.kind = after.kind;
  if (after.english !== before.english) changed.english = after.english;
  if (after.meaning !== before.meaning) changed.meaning = after.meaning;
  if (after.said !== before.said) changed.said = after.said;
  return changed;
}

/** The Conversations of Users. */
@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly learner: LearnerService,
    private readonly catalog: CatalogService,
  ) {}

  /** Records a new Conversation of the User, in the room the Room Token names. */
  async create(
    user: User,
    roomName: string,
    mode: LessonMode = 'lesson',
    lessonId?: string,
  ): Promise<void> {
    await this.prisma.conversation.create({
      data: { userId: user.id, roomName, mode, lessonId },
    });
  }

  /**
   * The User's Conversations, newest first. A Conversation the Agent recorded
   * no turn and no Note for is not a practice session, so it is left out.
   */
  async list(user: User): Promise<ConversationSummary[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        userId: user.id,
        OR: [{ turns: { some: {} } }, { notes: { some: {} } }],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: summarySelect,
    });
    const titles = await this.titlesOf(conversations);
    return conversations.map((conversation) =>
      conversationSummarySchema.parse(
        summarize(conversation, this.reportOf(conversation), titles),
      ),
    );
  }

  /** The User's Conversation in the room, with its Report once it is ready. `404` when it is not the User's. */
  async get(user: User, roomName: string): Promise<ConversationDetail> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { roomName, userId: user.id },
      select: summarySelect,
    });
    if (conversation === null) {
      throw new NotFoundException('There is no Conversation in that room.');
    }
    const report = this.reportOf(conversation);
    return conversationDetailSchema.parse({
      ...summarize(conversation, report, await this.titlesOf([conversation])),
      report: report?.content ?? null,
      stats: lessonStats(conversation.turns),
    });
  }

  /** The titles of the lessons and topic tests these were, by their ids. */
  private async titlesOf(
    conversations: readonly { readonly lessonId: string | null }[],
  ): Promise<ReadonlyMap<string, string>> {
    const ids = new Set(
      conversations.flatMap(({ lessonId }) => {
        const id = lessonIdSchema.safeParse(lessonId);
        return id.success ? [id.data] : [];
      }),
    );
    if (ids.size === 0) return new Map();
    const placed = await this.catalog.placed([...ids]);
    return new Map(placed.map(({ lesson }) => [lesson.id, lesson.title]));
  }

  /** The Notes of the User's Conversation in the room, oldest first. `404` when it is not the User's. */
  async listNotes(user: User, roomName: string): Promise<StoredNote[]> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { roomName, userId: user.id },
      select: {
        notes: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            kind: true,
            english: true,
            said: true,
            meaning: true,
            createdAt: true,
          },
        },
      },
    });
    if (conversation === null) {
      throw new NotFoundException('There is no Conversation in that room.');
    }
    return conversation.notes.map(({ createdAt, ...note }) => ({
      ...note,
      createdAt: createdAt.toISOString(),
    }));
  }

  /**
   * The Conversation's Report as the User may see it, or null when none was
   * started. Stored content that breaks the contract reads as failed, so
   * asking again writes it anew; only the room is logged, never the content.
   */
  private reportOf(conversation: {
    readonly roomName: string;
    readonly report: StoredReportContent | null;
  }): ReadableReport | null {
    if (conversation.report === null) return null;
    const { broken, ...report } = readStoredReport(conversation.report);
    if (broken) {
      this.logger.warn(
        `The stored Report of room ${conversation.roomName} breaks the contract; it reads as failed.`,
      );
    }
    return report;
  }

  /**
   * Stores a finished turn of the Conversation in the room. The Agent may
   * send a turn again, so a turn with the same `itemId` is updated, not added.
   * A repeat that leaves out `endedAt` keeps the one stored.
   */
  async recordTurn(roomName: string, turn: TurnIngest): Promise<void> {
    const { id: conversationId } = await this.conversationOf(roomName);
    const times = {
      startedAt: new Date(turn.startedAt),
      endedAt: turn.endedAt === undefined ? undefined : new Date(turn.endedAt),
    };
    await this.prisma.turn.upsert({
      where: { conversationId_itemId: { conversationId, itemId: turn.itemId } },
      create: {
        conversationId,
        itemId: turn.itemId,
        role: turn.role,
        text: turn.text,
        ...times,
      },
      update: { text: turn.text, ...times },
    });
  }

  /**
   * Stores a Note of the Conversation in the room. The Agent may write a Note
   * again, so one with the same kind and English changes nothing. Once the
   * Conversation holds `MAX_NOTES_PER_CONVERSATION` Notes, the rest are ignored.
   */
  async recordNote(roomName: string, note: Note): Promise<void> {
    const { id: conversationId } = await this.conversationOf(roomName);
    const stored = await this.prisma.note.count({ where: { conversationId } });
    if (stored >= MAX_NOTES_PER_CONVERSATION) return;
    await this.prisma.note.upsert({
      where: {
        conversationId_kind_english: {
          conversationId,
          kind: note.kind,
          english: note.english,
        },
      },
      create: { conversationId, ...note },
      update: {},
    });
  }

  /**
   * Deletes the Note the key names from the Conversation in the room: `done`,
   * or `not-found` or `ambiguous` and nothing is deleted. Only the Notes of
   * that Conversation count. `404` when no Conversation was created for the room.
   */
  async deleteNote(roomName: string, key: NoteKey): Promise<NoteChangeOutcome> {
    const { id: conversationId } = await this.conversationOf(roomName);
    const lookup = findNote(await this.storedNotesOf(conversationId), key);
    if (lookup.status !== 'found') {
      return this.settled(roomName, 'delete', lookup.status);
    }
    await this.prisma.note.delete({ where: { id: lookup.note.id } });
    return this.settled(roomName, 'delete', 'done');
  }

  /**
   * Changes the Note the key names in the Conversation in the room, as
   * `changeNote` decides; only the fields that differ are written. Anything
   * but `done` leaves the Note as it was. Never adds a Note, so a full
   * Conversation can be edited. `404` when no Conversation was created for the room.
   */
  async editNote(
    roomName: string,
    key: NoteKey,
    changes: NoteChanges,
  ): Promise<NoteChangeOutcome> {
    const { id: conversationId } = await this.conversationOf(roomName);
    const notes = await this.storedNotesOf(conversationId);
    const lookup = findNote(notes, key);
    if (lookup.status !== 'found') {
      return this.settled(roomName, 'edit', lookup.status);
    }
    const result = changeNote(notes, key, changes);
    if (result.status !== 'changed') {
      return this.settled(roomName, 'edit', result.status);
    }
    try {
      await this.prisma.note.update({
        where: { id: lookup.note.id },
        data: changedFields(lookup.note, result.note),
      });
    } catch (error) {
      // A twin written after the Notes were read: the unique key catches it.
      if (!isUniqueConstraintViolation(error)) throw error;
      return this.settled(roomName, 'edit', 'collision');
    }
    return this.settled(roomName, 'edit', 'done');
  }

  /**
   * Stores the end marker of the Conversation in the room: the Agent has sent
   * all it had. Only the first marker counts; a repeat changes nothing.
   */
  async recordEnd(roomName: string): Promise<void> {
    const { userId } = await this.conversationOf(roomName);
    await this.prisma.conversation.updateMany({
      where: { roomName, endedAt: null },
      data: { endedAt: new Date() },
    });
    // Whether or not this call set the end: processing is idempotent. Not
    // awaited, so the Agent's request does not wait for the model; it never rejects.
    void this.learner.processPending(userId);
  }

  /** The Conversation's Notes with what the rules of `note-changes` read. */
  private storedNotesOf(conversationId: string) {
    return this.prisma.note.findMany({
      where: { conversationId },
      select: {
        id: true,
        kind: true,
        english: true,
        meaning: true,
        said: true,
      },
    });
  }

  /** Logs how a change ended, with the room and the outcome only, never a Note's text. */
  private settled(
    roomName: string,
    action: 'delete' | 'edit',
    outcome: NoteChangeOutcome,
  ): NoteChangeOutcome {
    this.logger.log(`A Note ${action} in room ${roomName} ended: ${outcome}.`);
    return outcome;
  }

  /** `404` when no Conversation was created for the room. */
  private async conversationOf(
    roomName: string,
  ): Promise<{ id: string; userId: string }> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { roomName },
      select: { id: true, userId: true },
    });
    if (conversation === null) {
      throw new NotFoundException('There is no Conversation in that room.');
    }
    return conversation;
  }
}

/** The fields of a ConversationSummary, before they are checked against the contract. */
function summarize(
  conversation: {
    readonly roomName: string;
    readonly createdAt: Date;
    readonly lessonId: string | null;
    readonly turns: readonly {
      role: 'agent' | 'user';
      startedAt: Date;
      endedAt: Date | null;
    }[];
    readonly _count: { readonly notes: number };
  },
  report: { readonly status: ReportStatus } | null,
  titles: ReadonlyMap<string, string>,
): Record<string, unknown> {
  const lessonTitle = titles.get(conversation.lessonId ?? '');
  return {
    roomName: conversation.roomName,
    createdAt: conversation.createdAt.toISOString(),
    durationSeconds: conversationDurationSeconds(conversation.turns),
    reportStatus: report?.status ?? null,
    noteCount: conversation._count.notes,
    ...(conversation.lessonId !== null && { lessonId: conversation.lessonId }),
    ...(lessonTitle !== undefined && { lessonTitle }),
  };
}
