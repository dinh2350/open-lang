import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { LearnerModule } from '../learner/learner.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { AgentIngestController } from './agent-ingest.controller.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';
import { INGEST_QUEUE_NAME, IngestQueue } from './ingest-queue.js';
import { IngestProcessor } from './ingest.processor.js';

/**
 * The Conversation records: each Room Token creates one, and the Agent
 * reports into it. Its Notes and its end go through the ingest queue.
 */
@Module({
  imports: [
    CatalogModule,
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
  controllers: [AgentIngestController, ConversationsController],
  providers: [ConversationsService, IngestQueue, IngestProcessor],
  exports: [ConversationsService],
})
export class ConversationsModule {}
