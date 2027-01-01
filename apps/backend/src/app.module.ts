import { BullModule } from '@nestjs/bullmq';
import { type DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { backendEnvSchema, type BackendEnv } from './config/env.schema.js';
import { ConversationsModule } from './conversations/conversations.module.js';
import { HealthModule } from './health/health.module.js';
import { LearnerModule } from './learner/learner.module.js';
import { LiveKitModule } from './livekit/livekit.module.js';
import { MeetingsModule } from './meetings/meetings.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { UsersModule } from './users/users.module.js';

/** The ingest queue's prefix when `INGEST_QUEUE_PREFIX` is unset. */
const DEFAULT_INGEST_QUEUE_PREFIX = 'open-lang';

@Module({
  imports: [
    // The Redis behind the ingest queue. Its keys start with the prefix, so
    // checkouts that share one Redis keep their queues apart.
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>) => ({
        connection: { url: config.getOrThrow('REDIS_URL', { infer: true }) },
        prefix:
          config.get('INGEST_QUEUE_PREFIX', { infer: true }) ??
          DEFAULT_INGEST_QUEUE_PREFIX,
      }),
    }),
    AuthModule,
    CatalogModule,
    ConversationsModule,
    HealthModule,
    LearnerModule,
    LiveKitModule,
    MeetingsModule,
    ReportsModule,
    UsersModule,
    // Only the routes that use ThrottlerGuard are limited: register and
    // sign-in, each to 5 requests a minute per IP, to slow password guessing.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: minutes(1), limit: 5 }],
      errorMessage: 'Bạn thử quá nhiều lần. Hãy đợi một phút rồi thử lại.',
    }),
  ],
})
export class AppModule {
  /**
   * The application module with its validated environment. `forRoot` reads
   * the environment when it is called, so this runs at startup (and in each
   * test) instead of when this file is imported. The `.env` file is loaded by
   * `node --env-file-if-exists`, not here.
   */
  static async register(): Promise<DynamicModule> {
    return {
      module: AppModule,
      imports: [
        await ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validationSchema: backendEnvSchema,
        }),
      ],
    };
  }
}
