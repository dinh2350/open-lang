import {
  type CreateMeetingRequest,
  type InterpreterAccess,
  MEETING_LIMITS,
  type MeetingDetail,
  type MeetingKind,
  type MeetingLanguage,
  meetingLanguageSchema,
  type MeetingLine,
  type MeetingList,
  type MeetingSummary,
  type Minutes,
  type SaveMinutesRequest,
  type UpdateMeetingRequest,
} from '@open-lang/shared';
import {
  BadGatewayException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  type Meeting,
  type MeetingLine as StoredLine,
  Prisma,
} from '../generated/prisma/client.js';
import { messageOf } from '../message-of.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { INTERPRETER, type Interpreter } from './interpreter.js';
import { readMinutes } from './stored-minutes.js';
import {
  type MeetingRecord,
  MINUTES_WRITER,
  type MinutesWriter,
  type WrittenMinutes,
} from './minutes-writer.js';

/** Minutes still being written after this long are taken as lost, and may be started again. */
const WRITING_TIMEOUT_MS = 120_000;

/** How many Meetings a page of the list holds. */
const PAGE_SIZE = 30;

/** The lines of a Meeting, in the order they were said. */
const IN_ORDER = {
  orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
} satisfies Prisma.MeetingLineFindManyArgs;

const SUMMARY = {
  id: true,
  kind: true,
  title: true,
  language: true,
  createdAt: true,
  endedAt: true,
  minutesStatus: true,
  minutes: true,
  doneTasks: true,
} satisfies Prisma.MeetingSelect;

type MeetingWithLines = Meeting & { lines: StoredLine[] };

/** The customer's language; null when nothing is interpreted. */
function languageOf({
  language,
}: Pick<Meeting, 'language'>): MeetingLanguage | null {
  return meetingLanguageSchema.nullable().parse(language);
}

/** The minutes of a Meeting, once they are ready. */
function minutesOf({
  minutesStatus,
  minutes,
}: Pick<Meeting, 'minutesStatus' | 'minutes'>): Minutes | null {
  return minutesStatus === 'ready' ? readMinutes(minutes) : null;
}

function summaryOf(
  meeting: Pick<Meeting, keyof typeof SUMMARY>,
): MeetingSummary {
  return {
    id: meeting.id,
    kind: meeting.kind,
    title: meeting.title,
    language: languageOf(meeting),
    createdAt: meeting.createdAt.toISOString(),
    endedAt: meeting.endedAt?.toISOString() ?? null,
    minutesStatus: meeting.minutesStatus,
    openTasks:
      minutesOf(meeting)?.tasks.filter(
        ({ id }) => !meeting.doneTasks.includes(id),
      ).length ?? 0,
  };
}

function recordOf(meeting: MeetingWithLines): MeetingRecord {
  return {
    title: meeting.title,
    language: languageOf(meeting),
    context: meeting.context,
    terms: meeting.terms,
    notes: meeting.notes,
    heldAt: meeting.createdAt,
    lines: meeting.lines,
  };
}

/** The Meetings of each User, and their minutes. Another User's is a `404`. */
@Injectable()
export class MeetingsService {
  private readonly logger = new Logger(MeetingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(INTERPRETER) private readonly interpreter: Interpreter,
    @Inject(MINUTES_WRITER) private readonly writer: MinutesWriter,
  ) {}

  /**
   * A page of the User's Meetings, newest first, and what interprets them
   * here: of one kind or of both, those before the Meeting `before` or the
   * newest. A talk to interpret
   * is made before anyone speaks, so an empty one is left out.
   */
  async list(
    userId: string,
    { kind, before }: { kind?: MeetingKind; before?: string } = {},
  ): Promise<MeetingList> {
    const meetings = await this.prisma.meeting.findMany({
      where: {
        userId,
        kind,
        OR: [{ kind: 'notes' }, { lines: { some: {} } }],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      // One more than the page tells whether there is another.
      take: PAGE_SIZE + 1,
      ...(before !== undefined && { cursor: { id: before }, skip: 1 }),
      select: SUMMARY,
    });
    const page = meetings.slice(0, PAGE_SIZE);
    return {
      interpreter: this.interpreter.kind,
      meetings: page.map(summaryOf),
      ...(meetings.length > PAGE_SIZE && { next: page.at(-1)?.id }),
    };
  }

  async create(
    userId: string,
    request: CreateMeetingRequest,
  ): Promise<MeetingSummary> {
    return summaryOf(
      await this.prisma.meeting.create({
        data: { userId, ...request },
        select: SUMMARY,
      }),
    );
  }

  async get(userId: string, id: string): Promise<MeetingDetail> {
    const meeting = await this.find(userId, id);
    return {
      ...summaryOf(meeting),
      context: meeting.context,
      terms: meeting.terms,
      notes: meeting.notes,
      lines: meeting.lines.map(
        ({ id: lineId, speaker, original, translated, startedAt }) => ({
          id: lineId,
          speaker,
          original,
          translated,
          startedAt: startedAt.toISOString(),
        }),
      ),
      minutes: minutesOf(meeting),
      doneTasks: meeting.doneTasks,
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.meeting.deleteMany({
      where: { id, userId },
    });
    if (count === 0) throw this.notFound();
  }

  /** Lets the browser open the interpreter of a Meeting that goes on. */
  async open(userId: string, id: string): Promise<InterpreterAccess> {
    const meeting = await this.findOngoing(userId, id);
    try {
      return meeting.kind === 'notes'
        ? await this.interpreter.listen()
        : await this.interpreter.access({
            language: meetingLanguageSchema.parse(meeting.language),
            context: meeting.context,
            terms: meeting.terms,
          });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.warn(`Could not open the interpreter: ${messageOf(error)}`);
      throw new BadGatewayException('The interpreter could not be opened.');
    }
  }

  /** Saves lines of a Meeting that goes on, each over its earlier self. */
  async saveLines(
    userId: string,
    id: string,
    lines: readonly MeetingLine[],
  ): Promise<void> {
    await this.findOngoing(userId, id);
    const kept = await this.prisma.meetingLine.count({
      where: { meetingId: id, id: { notIn: lines.map((line) => line.id) } },
    });
    if (kept + lines.length > MEETING_LIMITS.lines) {
      throw new ConflictException('The Meeting keeps as many lines as it can.');
    }
    await this.prisma.$transaction(
      lines.map(({ id: lineId, speaker, original, translated, startedAt }) =>
        this.prisma.meetingLine.upsert({
          where: { meetingId_id: { meetingId: id, id: lineId } },
          create: {
            meetingId: id,
            id: lineId,
            speaker,
            original,
            translated,
            startedAt,
          },
          update: { original, translated },
        }),
      ),
    );
  }

  /** Saves the name of the Meeting, what the User wrote down, or both. */
  async update(
    userId: string,
    id: string,
    request: UpdateMeetingRequest,
  ): Promise<void> {
    const { count } = await this.prisma.meeting.updateMany({
      where: { id, userId },
      data: request,
    });
    if (count === 0) throw this.notFound();
  }

  /**
   * Ends the Meeting and starts its minutes, which are written in the
   * background; those of an interpreted talk wait until they are asked for.
   * Ending it again changes nothing, so it never replaces edited minutes.
   */
  async end(userId: string, id: string): Promise<void> {
    const { kind } = await this.requireOwned(userId, id);
    const { count } = await this.prisma.meeting.updateMany({
      where: { id, userId, endedAt: null },
      data: { endedAt: new Date() },
    });
    if (count === 1 && kind === 'notes') await this.startMinutes(userId, id);
  }

  /**
   * Goes on with a Meeting that ended. Its minutes are dropped, as they would
   * miss what is said from now on; a run still writing them stores nothing.
   */
  async resume(userId: string, id: string): Promise<void> {
    await this.requireOwned(userId, id);
    await this.prisma.meeting.updateMany({
      where: { id, endedAt: { not: null } },
      data: {
        endedAt: null,
        minutesStatus: null,
        minutes: Prisma.DbNull,
        doneTasks: [],
      },
    });
  }

  /** Saves the minutes as the User edited them. `409` unless they are ready. */
  async saveMinutes(
    userId: string,
    id: string,
    edited: SaveMinutesRequest,
  ): Promise<void> {
    const minutes = minutesOf(await this.requireOwned(userId, id));
    const { count } =
      minutes === null
        ? { count: 0 }
        : await this.prisma.meeting.updateMany({
            where: { id, minutesStatus: 'ready' },
            data: { minutes: { ...minutes, ...edited } },
          });
    if (count === 0) throw new ConflictException('The minutes are not ready.');
  }

  /**
   * Starts the minutes of an ended Meeting, again if they are ready, unless
   * they were started less than two minutes ago. `409` while the Meeting goes
   * on.
   */
  async startMinutes(userId: string, id: string): Promise<void> {
    const { endedAt } = await this.requireOwned(userId, id);
    if (endedAt === null) {
      throw new ConflictException('The Meeting has not ended.');
    }
    const startedAt = new Date();
    // One statement, so two requests never both start.
    const { count } = await this.prisma.meeting.updateMany({
      where: {
        id,
        OR: [
          { minutesStatus: null },
          { minutesStatus: { not: 'generating' } },
          {
            minutesStatus: 'generating',
            minutesStartedAt: {
              lt: new Date(startedAt.getTime() - WRITING_TIMEOUT_MS),
            },
          },
        ],
      },
      data: { minutesStatus: 'generating', minutesStartedAt: startedAt },
    });
    if (count === 0) return;
    this.writeMinutes(userId, id, startedAt).catch((error: unknown) => {
      this.logger.error(
        `Could not store the minutes of ${id}: ${messageOf(error)}`,
      );
    });
  }

  /** Ticks a task of the minutes off, or back on. */
  async tickTask(
    userId: string,
    id: string,
    taskId: string,
    done: boolean,
  ): Promise<void> {
    const { minutes } = await this.get(userId, id);
    if (!minutes?.tasks.some((task) => task.id === taskId)) {
      throw new NotFoundException('There is no such task.');
    }
    // One statement each, so two ticks at once both count.
    await (done
      ? this.prisma.meeting.updateMany({
          where: { id, NOT: { doneTasks: { has: taskId } } },
          data: { doneTasks: { push: taskId } },
        })
      : this.prisma
          .$executeRaw`UPDATE "Meeting" SET "doneTasks" = array_remove("doneTasks", ${taskId}) WHERE "id" = ${id}::uuid`);
  }

  /** Answers a question from what was said in the Meeting. */
  async ask(userId: string, id: string, question: string): Promise<string> {
    const meeting = await this.find(userId, id);
    try {
      return await this.writer.answer(recordOf(meeting), question);
    } catch (error) {
      this.logger.warn(`Could not answer about a Meeting: ${messageOf(error)}`);
      throw new BadGatewayException('The question could not be answered.');
    }
  }

  /**
   * Writes the minutes and stores them, unless a newer run took over. When
   * writing them again fails, the ones that were there stay.
   */
  private async writeMinutes(
    userId: string,
    id: string,
    startedAt: Date,
  ): Promise<void> {
    const meeting = await this.find(userId, id);
    let title = '';
    let outcome: Prisma.MeetingUpdateManyMutationInput;
    try {
      const written =
        meeting.lines.length === 0 && meeting.notes.trim() === ''
          ? NOTHING_SAID
          : await this.writer.write(recordOf(meeting));
      title = written.title.slice(0, MEETING_LIMITS.title);
      outcome = {
        minutesStatus: 'ready',
        minutes: written.minutes,
        doneTasks: [],
      };
    } catch (error) {
      this.logger.warn(`The minutes of ${id} failed: ${messageOf(error)}`);
      outcome = {
        minutesStatus: meeting.minutes === null ? 'failed' : 'ready',
      };
    }
    const thisRun = {
      id,
      minutesStatus: 'generating',
      minutesStartedAt: startedAt,
    } satisfies Prisma.MeetingWhereInput;
    await this.prisma.$transaction([
      // Only a Meeting the User has not named by now takes this name.
      this.prisma.meeting.updateMany({
        where: { ...thisRun, title: '' },
        data: { title },
      }),
      this.prisma.meeting.updateMany({ where: thisRun, data: outcome }),
    ]);
  }

  private async find(userId: string, id: string): Promise<MeetingWithLines> {
    const meeting = await this.prisma.meeting.findFirst({
      where: { id, userId },
      include: { lines: IN_ORDER },
    });
    if (meeting === null) throw this.notFound();
    return meeting;
  }

  private async requireOwned(userId: string, id: string): Promise<Meeting> {
    const meeting = await this.prisma.meeting.findFirst({
      where: { id, userId },
    });
    if (meeting === null) throw this.notFound();
    return meeting;
  }

  private async findOngoing(userId: string, id: string): Promise<Meeting> {
    const meeting = await this.requireOwned(userId, id);
    if (meeting.endedAt !== null) {
      throw new ConflictException('The Meeting has ended.');
    }
    return meeting;
  }

  private notFound(): NotFoundException {
    return new NotFoundException('There is no such Meeting.');
  }
}

/** The minutes of a Meeting in which nothing was said or written. */
const NOTHING_SAID = {
  title: '',
  minutes: { summary: '', sections: [], tasks: [], email: null },
} satisfies WrittenMinutes;
