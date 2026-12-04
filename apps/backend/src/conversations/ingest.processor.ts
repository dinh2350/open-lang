import { setTimeout as delay } from 'node:timers/promises';
import { ingestJobSchema, type IngestJob } from '@open-lang/shared';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import {
  Logger,
  NotFoundException,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { Job } from 'bullmq';
import {
  ConversationsService,
  type NoteChangeOutcome,
} from './conversations.service.js';
import { errorKindOf } from './error-kind.js';
import {
  INGEST_QUEUE_NAME,
  INGEST_RETRY_DELAY_MS,
  INGEST_TRIES,
} from './ingest-queue.js';

/**
 * The one worker of the ingest queue: it does the jobs one at a time, in the
 * order they were added, so a Note is saved before it is changed and the end
 * comes after every Note. A transient failure is tried again in place, which
 * keeps the order; a job that cannot be done (no Conversation in the room, a
 * refused change, a job that breaks the contract) is logged and dropped.
 * Logs carry the room, the job type and the outcome, never a Note's text.
 */
@Processor(INGEST_QUEUE_NAME, { concurrency: 1 })
export class IngestProcessor extends WorkerHost implements OnModuleDestroy {
  private readonly logger = new Logger(IngestProcessor.name);
  /** Whether the worker has ever reached Redis. */
  private connected = false;

  constructor(private readonly conversations: ConversationsService) {
    super();
  }

  async process(job: Job<IngestJob>): Promise<void> {
    const parsed = ingestJobSchema.safeParse(job.data);
    if (!parsed.success) {
      this.logger.warn(
        `Ingest job ${String(job.id)} (${job.name}) breaks the contract; it is dropped.`,
      );
      return;
    }
    const ingest = parsed.data;
    const about = `The ${ingest.type} job of room ${ingest.roomName}`;
    for (let attempt = 1; ; attempt += 1) {
      try {
        const outcome = await this.run(ingest);
        if (outcome === 'done') {
          this.logger.log(`${about} ended: done.`);
        } else {
          this.logger.warn(`${about} ended: ${outcome}; nothing changed.`);
        }
        return;
      } catch (error) {
        if (error instanceof NotFoundException) {
          this.logger.warn(`${about} ended: no Conversation; it is dropped.`);
          return;
        }
        const kind = errorKindOf(error);
        if (attempt >= INGEST_TRIES) {
          this.logger.error(
            `${about} failed ${String(INGEST_TRIES)} times (${kind}); it is kept as failed.`,
          );
          // Not the error itself: BullMQ stores the reason in Redis, and a
          // database error may echo the Note it was asked to write.
          throw new Error(`${about} failed: ${kind}.`);
        }
        this.logger.warn(
          `${about} failed (${kind}); trying again, try ${String(attempt + 1)} of ${String(INGEST_TRIES)}.`,
        );
        await delay(INGEST_RETRY_DELAY_MS);
      }
    }
  }

  @OnWorkerEvent('ready')
  onReady(): void {
    this.connected = true;
  }

  /**
   * A worker that never reached Redis holds no job, yet BullMQ's graceful
   * close waits for its main loop, which waits for Redis forever. Closing it
   * by force first lets the app stop; a connected worker is closed gracefully
   * by `@nestjs/bullmq`, after the job in flight.
   */
  async onModuleDestroy(): Promise<void> {
    if (!this.connected) await this.worker.close(true);
  }

  /** An error of the worker itself, such as a lost connection to Redis; BullMQ reconnects on its own. */
  @OnWorkerEvent('error')
  onError(error: unknown): void {
    this.logger.warn(`The ingest worker reported ${errorKindOf(error)}.`);
  }

  /** Does the job once. `404` when no Conversation was created for the room. */
  private async run(ingest: IngestJob): Promise<NoteChangeOutcome> {
    switch (ingest.type) {
      case 'saveNote':
        await this.conversations.recordNote(ingest.roomName, ingest.note);
        return 'done';
      case 'editNote':
        return this.conversations.editNote(
          ingest.roomName,
          ingest.key,
          ingest.changes,
        );
      case 'deleteNote':
        return this.conversations.deleteNote(ingest.roomName, ingest.key);
      case 'end':
        await this.conversations.recordEnd(ingest.roomName);
        return 'done';
    }
  }
}
