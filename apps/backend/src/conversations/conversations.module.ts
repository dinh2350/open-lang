import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { LearnerModule } from '../learner/learner.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { AgentIngestController } from './agent-ingest.controller.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';
import { INGEST_QUEUE_NAME, IngestQueue } from './ingest-queue.js';
import { IngestProcessor } from './ingest.processor.js';
import { TalkTimeController } from './talk-time.controller.js';
import { TalkTimeService } from './talk-time.service.js';

/**
 * The Conversation records: each Room Token creates one, and the Agent
 * reports into it. Its Notes and its end go through the ingest queue.
 */
@Module({
  imports: [
    PrismaModule,
    ReportsModule,
    LearnerModule,
    BullModule.registerQueue({
      name: INGEST_QUEUE_NAME,
      // One try for BullMQ: the worker retries in place, which keeps the order.
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: true,
        removeOnFail: 100,
      },
    }),
  ],
  controllers: [
    AgentIngestController,
    ConversationsController,
    TalkTimeController,
  ],
  providers: [
    ConversationsService,
    TalkTimeService,
    IngestQueue,
    IngestProcessor,
  ],
  exports: [ConversationsService, TalkTimeService],
})
export class ConversationsModule {}
