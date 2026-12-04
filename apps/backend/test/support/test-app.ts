import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { inject, vi } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { testDatabaseUrl } from '../database/test-database.js';

export const testEnv = {
  LIVEKIT_URL: 'ws://livekit.test:7880',
  LIVEKIT_API_KEY: 'test-api-key',
  LIVEKIT_API_SECRET: 'test-api-secret-with-at-least-32-chars',
  AGENT_NAME: 'test-agent',
  JWT_SECRET: randomBytes(32).toString('base64url'),
  AGENT_API_KEY: 'test-agent-api-key-with-at-least-32-chars',
  DATABASE_URL: testDatabaseUrl,
  REDIS_URL: inject('redisUrl'),
} as const;

/**
 * Starts the real application module, configured as `main.ts` does, against
 * `testEnv`, this worker's test database and the test Redis. Each app gets an
 * ingest queue of its own (a fresh `INGEST_QUEUE_PREFIX`) unless the caller
 * names one. An override of `undefined` removes that variable. `configure`
 * may replace providers, for example
 * `.overrideProvider(REPORT_MODEL).useValue(model)`.
 */
export async function startTestApp(
  envOverrides: Readonly<Record<string, string | undefined>> = {},
  configure: (builder: TestingModuleBuilder) => TestingModuleBuilder = (
    builder,
  ) => builder,
): Promise<INestApplication<App>> {
  const env = {
    ...testEnv,
    INGEST_QUEUE_PREFIX: `test-${randomUUID()}`,
    ...envOverrides,
  };
  for (const [name, value] of Object.entries(env)) {
    vi.stubEnv(name, value);
  }
  const moduleRef = await configure(
    Test.createTestingModule({
      imports: [await AppModule.register()],
    }),
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  await app.init();
  return app;
}

export async function stopTestApp(app: INestApplication<App>): Promise<void> {
  await app.close();
  vi.unstubAllEnvs();
}
