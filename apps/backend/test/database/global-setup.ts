import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Connection URL of the migrated template database in the test Postgres. */
    templateDatabaseUrl: string;
    /** Connection URL of the test Redis, which holds the ingest queues. */
    redisUrl: string;
  }
}

// The images docker-compose.yml runs.
const POSTGRES_IMAGE = 'postgres:18-alpine';
const REDIS_IMAGE = 'redis:8-alpine';
const TEMPLATE_DATABASE = 'open_lang_template';

const backendDirectory = path.resolve(import.meta.dirname, '..', '..');
const prisma = path.join(backendDirectory, 'node_modules', '.bin', 'prisma');

/**
 * Starts one throwaway Postgres and one throwaway Redis for the backend's
 * tests, and applies the migrations once, to a template database. Each Vitest
 * worker then copies the template into a database of its own (see
 * `test-database.ts`); each test app names its own ingest queue (see
 * `startTestApp`), so the tests share Redis but no jobs.
 */
export default async function startTestServices(project: TestProject) {
  const [container, redis] = await Promise.all([
    new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase(TEMPLATE_DATABASE)
      .start(),
    new RedisContainer(REDIS_IMAGE).start(),
  ]);
  const templateDatabaseUrl = container.getConnectionUri();
  await promisify(execFile)(prisma, ['migrate', 'deploy'], {
    cwd: backendDirectory,
    env: { ...process.env, DATABASE_URL: templateDatabaseUrl },
  });
  project.provide('templateDatabaseUrl', templateDatabaseUrl);
  project.provide('redisUrl', redis.getConnectionUrl());

  return async () => {
    await Promise.all([container.stop(), redis.stop()]);
  };
}
