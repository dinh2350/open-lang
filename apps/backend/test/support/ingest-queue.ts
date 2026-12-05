import { getQueueToken } from '@nestjs/bullmq';
import type { INestApplication } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { INGEST_QUEUE_NAME } from '../../src/conversations/ingest-queue.js';

/** How long the queue may take to empty before a test fails. */
const DRAIN_TIMEOUT_MS = 10_000;

/** The app's ingest queue, as BullMQ holds it. */
export function ingestQueueOf(app: INestApplication<App>): Queue {
  return app.get<Queue>(getQueueToken(INGEST_QUEUE_NAME));
}

/**
 * Resolves once the app's worker has run every job on its ingest queue: none
 * is waiting, active or delayed. Fails the test after `DRAIN_TIMEOUT_MS`.
 */
export async function drainIngestQueue(
  app: INestApplication<App>,
): Promise<void> {
  const queue = ingestQueueOf(app);
  await vi.waitFor(
    async () => {
      // Only waiting, active and delayed jobs count: nothing in the queue is
      // prioritized, paused or waiting for children.
      const counts = await queue.getJobCounts('waiting', 'active', 'delayed');
      if (Object.values(counts).some((count) => count > 0)) {
        throw new Error(
          `The ingest queue still holds jobs: ${JSON.stringify(counts)}`,
        );
      }
    },
    { timeout: DRAIN_TIMEOUT_MS, interval: 20 },
  );
}
