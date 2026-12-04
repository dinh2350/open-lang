import type { IngestJob } from '@open-lang/shared';
import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  type OnModuleInit,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { errorKindOf } from './error-kind.js';

/** The queue of what the Agent sends about a Conversation, done in order. */
export const INGEST_QUEUE_NAME = 'ingest';
/** How often the worker tries a job that fails for a transient reason. */
export const INGEST_TRIES = 3;
/** How long the worker waits between two tries of a job. */
export const INGEST_RETRY_DELAY_MS = 250;
/** How long a route waits for Redis to take a job before it answers 503. */
export const INGEST_ENQUEUE_TIMEOUT_MS = 2000;

/** Where the Agent's routes put their jobs for the worker (`IngestProcessor`). */
@Injectable()
export class IngestQueue implements OnModuleInit {
  private readonly logger = new Logger(IngestQueue.name);

  constructor(
    @InjectQueue(INGEST_QUEUE_NAME) private readonly queue: Queue<IngestJob>,
  ) {}

  /** An error of the queue, such as a lost connection to Redis, is logged; BullMQ reconnects on its own. */
  onModuleInit(): void {
    this.queue.on('error', (error) => {
      this.logger.warn(`The ingest queue reported ${errorKindOf(error)}.`);
    });
  }

  /**
   * Puts the job at the end of the queue. `503` when Redis does not take it
   * within `INGEST_ENQUEUE_TIMEOUT_MS`; BullMQ may still add it once Redis is
   * back.
   *
   * The order contract: the queue keeps the order of the jobs it receives
   * (one backend process, one worker, concurrency 1), nothing more. A job
   * that got a `503` can land late, and the caller's retry can add it again.
   * A late duplicate is not harmless in general: a `saveNote` that runs after
   * a later `deleteNote` or `editNote` of the same Note brings the Note back.
   * So the caller must send a room's Note commands one at a time, each
   * awaited through all its retries, and must not send the next before the
   * previous has answered or given up.
   */
  async add(job: IngestJob): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => {
        resolve('timeout');
      }, INGEST_ENQUEUE_TIMEOUT_MS);
    });
    let failure: string | undefined;
    try {
      const added = await Promise.race([
        this.queue.add(job.type, job),
        timeout,
      ]);
      if (added === 'timeout') failure = 'Redis did not answer in time';
    } catch (error) {
      failure = errorKindOf(error);
    } finally {
      clearTimeout(timer);
    }
    if (failure !== undefined) {
      this.logger.error(
        `The ${job.type} job of room ${job.roomName} was not queued: ${failure}.`,
      );
      throw new ServiceUnavailableException(
        'The queue cannot take this now. Try again later.',
      );
    }
  }
}
