import {
  type Habit,
  LEARNER_BRIEF_LIMITS,
  LEARNER_BRIEF_VERSION,
  LESSON_SECONDS,
  levelSchema,
  normalizeKey,
  type LearnerBrief,
  type Level,
  type NoteKind,
  type LearnerItemView,
  PROGRESS_MISSED_ITEMS,
  PROGRESS_WEEKS,
  type Progress,
  WARM_UP_SENTENCES,
} from '@open-lang/shared';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import { z } from 'zod';
import { isOverAt } from '../conversations/is-over.js';
import { Prisma } from '../generated/prisma/client.js';
import { messageOf } from '../message-of.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConversationMeasures } from './conversation-measures.service.js';
import {
  LEARNER_MODEL,
  type LearnerJudgeInput,
  type LearnerJudgment,
  type LearnerModel,
} from './learner-model.js';
import {
  applyOutcome,
  newSchedule,
  statusOf,
  type Outcome,
} from './spacing.js';
import { hasWords, trueMistakes } from './true-mistakes.js';

/** The most items the model is asked about in one Conversation. */
const MAX_TRACKED_ITEMS = 60;
/** How many times the model is asked before the Conversation goes without a judgment. */
const JUDGE_ATTEMPTS = 3;
/** A practice counts as had once the User spoke this many times in it. */
const PRACTICE_TURNS = 3;

const NO_JUDGMENT: LearnerJudgment = { matches: [], outcomes: [] };

interface TrackedItem {
  readonly id: string;
  readonly english: string;
  readonly meaning: string;
  readonly intervalDays: number;
  readonly dueAt: Date;
}

interface StoredNote {
  readonly kind: NoteKind;
  readonly english: string;
  readonly meaning: string;
  /** What the User said wrong; only a correction has it. */
  readonly said: string | null;
}

interface StoredTurn {
  readonly role: 'agent' | 'user';
  readonly text: string;
}

/** What one Conversation brings to the User's items. */
interface Lesson {
  readonly conversationId: string;
  readonly userId: string;
  /** When the Conversation took place. */
  readonly at: Date;
  /** The lesson written for the User it was, if any. */
  readonly userLessonId: string | null;
  readonly turns: readonly StoredTurn[];
  readonly notes: readonly StoredNote[];
  readonly tracked: readonly TrackedItem[];
  readonly judgment: LearnerJudgment;
}

/** What the Notes of one Conversation did to the User's existing items. */
interface Ledger {
  /** The items a Note taught again. */
  readonly taughtAgain: ReadonlySet<string>;
  /** The tracked items a `correction` Note taught again: the User missed them. */
  readonly corrected: ReadonlySet<string>;
}

/**
 * The tracked item the model matched to each Note, by the Note's index: the
 * first match of a Note counts, and a match to an index out of range or to
 * an item the model was not asked about is ignored.
 */
function matchesOf(
  { matches }: LearnerJudgment,
  noteCount: number,
  trackedIds: ReadonlySet<string>,
): Map<number, string> {
  const matched = new Map<number, string>();
  for (const { noteIndex, itemId } of matches) {
    const inRange = noteIndex >= 0 && noteIndex < noteCount;
    if (inRange && trackedIds.has(itemId) && !matched.has(noteIndex)) {
      matched.set(noteIndex, itemId);
    }
  }
  return matched;
}

const MILLISECONDS_PER_DAY = 86_400_000;

/** The scores in the content of a Report, or null when it holds none. */
function levelOf(content: unknown): Level | null {
  const report = z.object({ level: levelSchema }).safeParse(content);
  return report.success ? report.data.level : null;
}

/** Keeps each User's learner items: what the tutor taught, and when to bring it back. */
@Injectable()
export class LearnerService implements OnModuleDestroy {
  private readonly logger = new Logger(LearnerService.name);
  /** The latest run of each User; a new run waits for it. */
  private readonly runs = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LEARNER_MODEL) private readonly model: LearnerModel,
    private readonly measures: ConversationMeasures,
  ) {}

  /**
   * Takes the User's ended Conversations that were not processed yet, oldest
   * first, into the User's items. Runs of one User go one at a time. Never
   * rejects: a failure is logged, and what it left unprocessed is taken by a
   * later run.
   */
  processPending(userId: string, now: Date = new Date()): Promise<void> {
    const previous = this.runs.get(userId) ?? Promise.resolve();
    const run = previous
      .then(() => this.processAll(userId, now))
      .catch((error: unknown) => {
        this.logger.error(
          `Could not update the learner profile of ${userId}: ${messageOf(error)}`,
        );
      })
      .finally(() => {
        // A later run that chained onto this one has taken its place.
        if (this.runs.get(userId) === run) this.runs.delete(userId);
      });
    this.runs.set(userId, run);
    return run;
  }

  /**
   * What the Agent is told about the User before a Conversation: the items
   * the User saw most recently, newest first, with whether each is still being
   * learned. It holds at most `LEARNER_BRIEF_LIMITS.items` items and its JSON
   * at most `LEARNER_BRIEF_LIMITS.bytes` bytes: the oldest items are left out
   * to fit. Rejects when the database fails, so the caller can go without it.
   *
   * A `review` holds only the items that are due, the ones missed most first.
   * A lesson also gets the sentences to start with: the due ones the User got
   * wrong before, the ones missed most first.
   * An `assessment` holds none: it measures what the User can do unprompted.
   */
  async briefFor(
    userId: string,
    now: Date = new Date(),
    focus?: LearnerBrief['focus'],
  ): Promise<LearnerBrief> {
    if (focus === 'assessment') {
      return { version: LEARNER_BRIEF_VERSION, items: [], focus };
    }
    const isReview = focus === 'review';
    const stored = await this.prisma.learnerItem.findMany({
      where: { userId, ...(isReview && { dueAt: { lte: now } }) },
      orderBy: isReview
        ? [{ lapses: 'desc' }, { dueAt: 'asc' }, { id: 'asc' }]
        : [{ lastSeenAt: 'desc' }, { id: 'asc' }],
      take: LEARNER_BRIEF_LIMITS.items,
      select: {
        english: true,
        meaning: true,
        intervalDays: true,
        dueAt: true,
      },
    });
    const items = stored.map(({ english, meaning, intervalDays, dueAt }) => ({
      english,
      meaning,
      status: statusOf({ intervalDays, dueAt }, now),
    }));
    const warmUp = focus === undefined ? await this.warmUpFor(userId, now) : [];
    const brief: LearnerBrief = {
      version: LEARNER_BRIEF_VERSION,
      items,
      ...(warmUp.length > 0 && { warmUp }),
      ...(focus !== undefined && { focus }),
    };
    while (
      items.length > 0 &&
      Buffer.byteLength(JSON.stringify(brief)) > LEARNER_BRIEF_LIMITS.bytes
    ) {
      items.pop();
    }
    return brief;
  }

  private warmUpFor(
    userId: string,
    now: Date,
  ): Promise<{ english: string; meaning: string }[]> {
    return this.prisma.learnerItem.findMany({
      where: { userId, fromMistake: true, dueAt: { lte: now } },
      orderBy: [{ lapses: 'desc' }, { dueAt: 'asc' }, { id: 'asc' }],
      take: WARM_UP_SENTENCES,
      select: { english: true, meaning: true },
    });
  }

  /**
   * The User's items as the Đã học page shows them, the ones due soonest
   * first. An item whose review time has come is due, whatever its interval.
   */
  async itemsFor(
    userId: string,
    now: Date = new Date(),
  ): Promise<LearnerItemView[]> {
    const stored = await this.prisma.learnerItem.findMany({
      where: { userId },
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
      select: {
        english: true,
        meaning: true,
        intervalDays: true,
        dueAt: true,
      },
    });
    return stored.map(({ english, meaning, intervalDays, dueAt }) => ({
      english,
      meaning,
      group: dueAt <= now ? 'due' : statusOf({ intervalDays, dueAt }, now),
      dueAt: dueAt.toISOString(),
    }));
  }

  /**
   * The User's lessons of the last weeks, those they spoke in, the items they
   * forgot most, and the scores of their latest level check that has them.
   */
  async progressFor(userId: string, now: Date = new Date()): Promise<Progress> {
    const since = new Date(
      now.getTime() - PROGRESS_WEEKS * 7 * MILLISECONDS_PER_DAY,
    );
    await this.measures.measurePending(userId, now);
    const [conversations, missed, levelCheck] = await Promise.all([
      this.prisma.conversation.findMany({
        where: {
          userId,
          createdAt: { gte: since },
          userTurns: { gt: 0 },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { createdAt: true, spokenSeconds: true },
      }),
      this.prisma.learnerItem.findMany({
        where: { userId, lapses: { gt: 0 } },
        orderBy: [{ lapses: 'desc' }, { english: 'asc' }],
        take: PROGRESS_MISSED_ITEMS,
        select: { english: true, meaning: true, lapses: true },
      }),
      this.prisma.report.findFirst({
        where: {
          conversation: { userId, mode: 'assessment' },
          // A check whose Report has no scores does not hide an earlier one.
          content: { path: ['level'], not: Prisma.AnyNull },
        },
        orderBy: { conversation: { createdAt: 'desc' } },
        select: { content: true },
      }),
    ]);
    return {
      lessons: conversations.map(({ createdAt, spokenSeconds }) => ({
        at: createdAt.toISOString(),
        spokenSeconds,
      })),
      missed,
      level: levelOf(levelCheck?.content),
    };
  }

  /** All the User's lessons that were long enough to count, newest first. */
  async habitOf(userId: string): Promise<Habit> {
    await this.measures.measurePending(userId);
    const [lessons, any] = await Promise.all([
      this.prisma.conversation.findMany({
        where: { userId, durationSeconds: { gte: LESSON_SECONDS } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true, durationSeconds: true },
      }),
      this.prisma.conversation.findFirst({
        where: {
          userId,
          OR: [{ turns: { some: {} } }, { notes: { some: {} } }],
        },
        select: { id: true },
      }),
    ]);
    return {
      hasStarted: any !== null,
      lessons: lessons.map(({ createdAt, durationSeconds }) => ({
        createdAt: createdAt.toISOString(),
        durationSeconds: durationSeconds ?? 0,
      })),
    };
  }

  /** Waits for the runs in progress, so none is cut off by the shutdown. */
  async onModuleDestroy(): Promise<void> {
    // A run started during the drain fails open: its Conversation stays
    // unprocessed, and the next Room Token takes it.
    await Promise.all(this.runs.values());
  }

  private async processAll(userId: string, now: Date): Promise<void> {
    // Not strictly oldest first, on purpose: an older Conversation with no end
    // marker becomes eligible 6 hours after it started, so it may come after a
    // newer ended one. That is safe: an item is tracked only when it was seen
    // before the Conversation, and nothing is moved back in time.
    const conversations = await this.prisma.conversation.findMany({
      where: {
        userId,
        learnerUpdatedAt: null,
        AND: [
          { OR: [{ turns: { some: {} } }, { notes: { some: {} } }] },
          isOverAt(now),
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, createdAt: true, userLessonId: true },
    });
    for (const conversation of conversations) {
      const lesson = await this.lessonOf(userId, conversation);
      try {
        await this.apply(lesson, now);
      } catch (error) {
        // The later Conversations may depend on this one: they wait for the next run.
        this.logger.warn(
          `Could not update the learner profile from ${conversation.id}: ${messageOf(error)}`,
        );
        return;
      }
    }
  }

  /** Reads the Conversation and the items it may test, and asks the model about them. */
  private async lessonOf(
    userId: string,
    {
      id: conversationId,
      createdAt: at,
      userLessonId,
    }: { id: string; createdAt: Date; userLessonId: string | null },
  ): Promise<Lesson> {
    const [turns, notes, tracked] = await Promise.all([
      this.prisma.turn.findMany({
        where: { conversationId },
        orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
        select: { role: true, text: true },
      }),
      this.prisma.note.findMany({
        where: { conversationId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { kind: true, english: true, meaning: true, said: true },
      }),
      // Only what was seen before the Conversation can be recalled in it.
      // Read outside the transaction: safe with one backend process, since
      // the runs of one User are chained and none changes them meanwhile.
      this.prisma.learnerItem.findMany({
        where: { userId, lastSeenAt: { lt: at } },
        orderBy: [{ lastSeenAt: 'desc' }, { id: 'desc' }],
        take: MAX_TRACKED_ITEMS,
        select: {
          id: true,
          english: true,
          meaning: true,
          intervalDays: true,
          dueAt: true,
        },
      }),
    ]);
    // Asked even with nothing to recall: the User may have made mistakes.
    const judgment =
      turns.length === 0
        ? NO_JUDGMENT
        : await this.judge(conversationId, {
            transcript: turns,
            notes: notes.map(({ kind, english, meaning }, index) => ({
              index,
              kind,
              english,
              meaning,
            })),
            items: tracked.map(({ id, english, meaning }) => ({
              id,
              english,
              meaning,
            })),
          });
    return {
      conversationId,
      userId,
      at,
      userLessonId,
      turns,
      notes,
      tracked,
      judgment,
    };
  }

  /** The model's judgment, or none when every attempt failed. */
  private async judge(
    conversationId: string,
    input: LearnerJudgeInput,
  ): Promise<LearnerJudgment> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= JUDGE_ATTEMPTS; attempt++) {
      try {
        return await this.model.judge(input);
      } catch (error) {
        lastError = error;
      }
    }
    this.logger.warn(
      `The learner model could not judge ${conversationId}; its Notes are kept without a judgment: ${messageOf(lastError)}`,
    );
    return NO_JUDGMENT;
  }

  /**
   * Claims the Conversation and stores what it taught and tested, in one
   * transaction: a Conversation another run claimed first changes nothing.
   */
  private async apply(lesson: Lesson, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.conversation.updateMany({
        where: { id: lesson.conversationId, learnerUpdatedAt: null },
        data: { learnerUpdatedAt: now },
      });
      if (count === 0) return;
      const ledger = await this.storeNotes(transaction, lesson);
      await this.storeOutcomes(transaction, lesson, ledger);
      await this.storeMistakes(transaction, lesson);
      await this.markPractised(transaction, lesson, now);
    });
  }

  /**
   * Creates an item from each new Note. A Note with the key of an item, or
   * one the model matched to a tracked item, teaches that item again: only
   * when it was last seen moves, unless it is a correction of a tracked item
   * (see `storeOutcomes`). Returns the ids of the items taught again, and of
   * the tracked items corrected.
   */
  private async storeNotes(
    transaction: Prisma.TransactionClient,
    { userId, at, notes, tracked, judgment }: Lesson,
  ): Promise<Ledger> {
    const trackedIds = new Set(tracked.map(({ id }) => id));
    const matched = matchesOf(judgment, notes.length, trackedIds);
    const keys = notes.map(({ english }) => normalizeKey(english));
    const existing = await transaction.learnerItem.findMany({
      where: { userId, key: { in: keys.filter((key) => key !== '') } },
      select: { id: true, key: true },
    });
    const idByKey = new Map(existing.map(({ id, key }) => [key, id]));

    const taughtAgain = new Set<string>();
    const corrected = new Set<string>();
    for (const [index, note] of notes.entries()) {
      const key = keys[index] ?? '';
      if (key === '') continue;
      const itemId = idByKey.get(key) ?? matched.get(index);
      if (itemId !== undefined) {
        taughtAgain.add(itemId);
        // Only a tracked item was there to be got wrong: one this
        // Conversation created, or one seen after it, gets no lapse.
        if (note.kind === 'correction' && trackedIds.has(itemId)) {
          corrected.add(itemId);
        }
        continue;
      }
      const created = await transaction.learnerItem.create({
        data: {
          userId,
          kind: note.kind === 'word' ? 'word' : 'phrase',
          english: note.english,
          meaning: note.meaning,
          key,
          firstSeenAt: at,
          lastSeenAt: at,
          ...newSchedule(at),
        },
        select: { id: true },
      });
      idByKey.set(key, created.id);
    }

    // Never move it back, should a later Conversation have taught it already.
    await transaction.learnerItem.updateMany({
      where: { id: { in: [...taughtAgain] }, lastSeenAt: { lt: at } },
      data: { lastSeenAt: at },
    });
    return { taughtAgain, corrected };
  }

  /**
   * Keeps what the User said wrong, and has the right sentence come back for
   * review from the start of the schedule. One the tutor already corrected has
   * its item from that Note, which only learns where it comes from.
   */
  private async storeMistakes(
    transaction: Prisma.TransactionClient,
    { conversationId, userId, at, turns, notes, judgment }: Lesson,
  ): Promise<void> {
    const mistakes = trueMistakes(judgment.mistakes ?? [], turns);
    await transaction.mistake.createMany({
      data: mistakes.map((mistake) => ({
        ...mistake,
        userId,
        conversationId,
        at,
      })),
    });
    const corrections = notes.filter(({ kind }) => kind === 'correction');
    await transaction.learnerItem.updateMany({
      where: {
        userId,
        key: { in: corrections.map(({ english }) => normalizeKey(english)) },
      },
      data: { fromMistake: true },
    });
    for (const { said, english, meaning } of mistakes) {
      const isCorrected = corrections.some(
        ({ said: noted }) =>
          noted !== null && (hasWords(noted, said) || hasWords(said, noted)),
      );
      if (isCorrected) continue;
      const key = normalizeKey(english);
      const again = { fromMistake: true, lastSeenAt: at, ...newSchedule(at) };
      const known = await transaction.learnerItem.findUnique({
        where: { userId_key: { userId, key } },
        select: { id: true, lastSeenAt: true },
      });
      if (known === null) {
        await transaction.learnerItem.create({
          data: {
            userId,
            kind: 'phrase',
            english,
            meaning,
            key,
            firstSeenAt: at,
            ...again,
          },
        });
      } else {
        await transaction.learnerItem.update({
          where: { id: known.id },
          // What a later Conversation showed of it stands.
          data: known.lastSeenAt > at ? { fromMistake: true } : again,
        });
      }
    }
  }

  /**
   * Once the User had the practice of a kind of mistake, the ones made before
   * it no longer ask for another.
   */
  private async markPractised(
    transaction: Prisma.TransactionClient,
    { userId, userLessonId, at, turns }: Lesson,
    now: Date,
  ): Promise<void> {
    if (userLessonId === null) return;
    const spoken = turns.filter(({ role }) => role === 'user').length;
    if (spoken < PRACTICE_TURNS) return;
    const lesson = await transaction.userLesson.findFirst({
      where: { userId, id: userLessonId },
      select: { mistakeGroup: true },
    });
    if (typeof lesson?.mistakeGroup !== 'string') return;
    await transaction.mistake.updateMany({
      where: {
        userId,
        group: lesson.mistakeGroup,
        practisedAt: null,
        at: { lt: at },
      },
      data: { practisedAt: now },
    });
  }

  /**
   * Applies an outcome to each tracked item once. A tracked item the tutor
   * corrected in this Conversation was missed, whatever the model says or
   * whether it answered at all. Otherwise the model's first outcome for an
   * item counts, except a recall of an item taught again in this
   * Conversation: the User repeating what the tutor just taught proves
   * nothing. A miss of such an item still counts.
   *
   * This deliberately refines "a Note with the key of an existing item only
   * moves when it was last seen": a wrong profile must never hide what the
   * User still needs, so any doubt may only shorten an interval, never keep
   * a long one. A mastered item the User got wrong would otherwise stay
   * mastered, and the next brief would tell the tutor not to teach it.
   */
  private async storeOutcomes(
    transaction: Prisma.TransactionClient,
    { at, tracked, judgment }: Lesson,
    { taughtAgain, corrected }: Ledger,
  ): Promise<void> {
    const outcomes = new Map<string, Outcome>(
      [...corrected].map((itemId) => [itemId, 'missed']),
    );
    const judged = new Set<string>();
    for (const { itemId, outcome } of judgment.outcomes) {
      if (judged.has(itemId)) continue;
      judged.add(itemId);
      if (corrected.has(itemId)) continue;
      if (outcome === 'recalled' && taughtAgain.has(itemId)) continue;
      outcomes.set(itemId, outcome);
    }

    const trackedById = new Map(tracked.map((item) => [item.id, item]));
    for (const [itemId, outcome] of outcomes) {
      const item = trackedById.get(itemId);
      if (item === undefined) continue;
      const { schedule, effect } = applyOutcome(item, outcome, at);
      await transaction.learnerItem.update({
        where: { id: itemId },
        data: {
          ...schedule,
          lastSeenAt: at,
          ...(effect === 'grew' && { correctRecalls: { increment: 1 } }),
          ...(effect === 'reset' && { lapses: { increment: 1 } }),
        },
      });
    }
  }
}
