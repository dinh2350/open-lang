import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { defineConfig, devices } from '@playwright/test';

// Expects the Docker Compose stack to be up; the root `test:e2e` script starts it.
const LIVEKIT_URL = 'ws://localhost:7880';
// A developer's own servers may have the usual ports. E2E_PORT_OFFSET moves
// these away from them; Playwright workers inherit it and the backend's address.
const portOffset = Number(process.env.E2E_PORT_OFFSET ?? 0);
const portFrom = (usual: number) => String(usual + portOffset);
const BACKEND_PORT = portFrom(3000);
const FRONTEND_PORT = portFrom(5173);
const INVITED_BACKEND_PORT = portFrom(3001);
const INVITED_FRONTEND_PORT = portFrom(5174);
const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;
const FRONTEND_URL = `http://localhost:${FRONTEND_PORT}`;
process.env.E2E_BACKEND_URL = BACKEND_URL;
// The app as it is deployed: a production build, whose backend takes an invite
// code. Everything else is tested without one.
const INVITED_BACKEND_URL = `http://localhost:${INVITED_BACKEND_PORT}`;
const INVITED_FRONTEND_URL = `http://localhost:${INVITED_FRONTEND_PORT}`;
const AGENT_HEALTH_URL = 'http://localhost:8081';

// Compose publishes Postgres on POSTGRES_PORT, from the shell or else the
// root .env. The end-to-end tests use a database of their own on it.
const rootEnvFile = path.join(import.meta.dirname, '..', '.env');
const rootEnv = existsSync(rootEnvFile)
  ? parseEnv(readFileSync(rootEnvFile, 'utf8'))
  : {};
const postgresPort =
  process.env.POSTGRES_PORT ?? rootEnv.POSTGRES_PORT ?? '5432';
const DATABASE_URL = `postgresql://open_lang:open_lang@localhost:${postgresPort}/open_lang_e2e`;
// A test that needs time to have passed changes a row itself; Playwright
// workers inherit this through the environment.
process.env.E2E_DATABASE_URL = DATABASE_URL;

// Compose publishes Redis on REDIS_PORT, from the shell or else the root .env.
const redisPort = process.env.REDIS_PORT ?? rootEnv.REDIS_PORT ?? '6379';
const REDIS_URL = `redis://localhost:${redisPort}`;

// Several git worktrees share one LiveKit server, and a developer's own Agent
// may be registered with it too. A run-unique Agent name makes sure the Agent
// started here is the one that receives the dispatch. Playwright workers
// inherit it through the environment, so they see the same name.
process.env.E2E_AGENT_NAME ??= `e2e-agent-${randomUUID()}`;

// Git worktrees share one Redis too, so a run-unique queue prefix keeps this
// run's ingest jobs apart from every other run's. Like the Agent name, it goes
// through the environment so the Playwright workers see the same prefix.
process.env.E2E_INGEST_QUEUE_PREFIX ??= `e2e-${randomUUID()}`;
const INGEST_QUEUE_PREFIX = process.env.E2E_INGEST_QUEUE_PREFIX;

// A new key every run, shared by the backend and the Agent, which sends the
// transcript with it. The tests send turns and Notes with it too, in the
// Agent's place: Playwright workers inherit it through the environment.
process.env.E2E_AGENT_API_KEY ??= randomBytes(48).toString('base64url');
const AGENT_API_KEY = process.env.E2E_AGENT_API_KEY;

// Playwright workers inherit both through the environment.
process.env.E2E_INVITE_CODE ??= randomBytes(12).toString('base64url');
process.env.E2E_INVITED_FRONTEND_URL = INVITED_FRONTEND_URL;

const liveKitEnv = {
  LIVEKIT_URL,
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'secret',
  AGENT_NAME: process.env.E2E_AGENT_NAME,
};

const backendEnv = {
  ...liveKitEnv,
  DATABASE_URL,
  REDIS_URL,
  INGEST_QUEUE_PREFIX,
  // A new secret every run: no Auth Token outlives it.
  JWT_SECRET: randomBytes(32).toString('base64url'),
  AGENT_API_KEY,
  // Canned Reports: no AI calls, and an outcome the tests can check.
  REPORT_PROVIDER: 'fake',
  // The learner profile's model judges nothing, so no AI calls and
  // intervals never move; the Notes still become items.
  LEARNER_PROVIDER: 'fake',
  // Canned lines and minutes: no AI calls.
  MEETING_PROVIDER: 'fake',
  // As on the live site. Every test has Users of its own.
  DAILY_TALK_MINUTES: '10',
  // Blank is unset: what a developer's own .env has must not change the pages.
  INVITE_CODE: '',
  GOOGLE_SIGN_IN_CLIENT_ID: '',
  GOOGLE_SIGN_IN_CLIENT_SECRET: '',
  FACEBOOK_APP_ID: '',
  FACEBOOK_APP_SECRET: '',
};

const microphoneWav = path.join(import.meta.dirname, 'fixtures', 'hello.wav');

// Set E2E_EVIDENCE_DIR (relative to the repository root) to keep a video, a
// screenshot and a trace of every test, as evidence that a change works.
const evidenceDirectory =
  process.env.E2E_EVIDENCE_DIR === undefined
    ? undefined
    : path.resolve(import.meta.dirname, '..', process.env.E2E_EVIDENCE_DIR);

export default defineConfig({
  testDir: './tests',
  // Runs once the servers below are up.
  globalSetup: './global-setup.ts',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  timeout: 60_000,
  reporter: 'list',
  ...(evidenceDirectory !== undefined && {
    outputDir: path.join(evidenceDirectory, 'artifacts'),
  }),
  use: {
    baseURL: FRONTEND_URL,
    ...(evidenceDirectory === undefined
      ? { trace: 'retain-on-failure' }
      : { trace: 'on', video: 'on', screenshot: 'on' }),
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        permissions: ['microphone'],
        // Headless Chromium draws WebGL in software (SwiftShader), where the
        // moving Aura takes most of the machine's CPU. The Agent's server
        // then reports itself full, and LiveKit sends no Agent to the next
        // test's room. Reduced motion draws the Aura once and keeps it still.
        // The moving Aura is covered by `the aura moves when motion is
        // allowed` only.
        reducedMotion: 'reduce',
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            `--use-file-for-fake-audio-capture=${microphoneWav}`,
          ],
        },
      },
    },
  ],
  // Fresh servers on every run: reusing one that is already listening could
  // test another worktree's code.
  webServer: [
    {
      name: 'backend',
      // Migrating creates the database on the first run.
      command:
        'pnpm --filter @open-lang/backend db:migrate:deploy && pnpm --filter @open-lang/backend start',
      url: `${BACKEND_URL}/api/health`,
      env: { ...backendEnv, PORT: BACKEND_PORT },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: 'agent',
      command: 'pnpm --filter @open-lang/agent start',
      url: AGENT_HEALTH_URL,
      // The fake Provider needs no API key and makes no AI calls.
      env: {
        ...liveKitEnv,
        AGENT_MODE: 'realtime',
        REALTIME_PROVIDER: 'fake',
        // The browser and every server share this machine. On a small one,
        // such as a CI runner, the CPU passes the limit above which LiveKit
        // sends the Agent to no room.
        AGENT_IGNORE_LOAD: 'true',
        BACKEND_URL,
        AGENT_API_KEY,
      },
      // Shows the Agent's Conversation start and end logs in the test output.
      stdout: 'pipe',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: 'frontend',
      command: `pnpm --filter @open-lang/frontend dev --port ${FRONTEND_PORT}`,
      url: FRONTEND_URL,
      env: { BACKEND_URL },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: 'backend with an invite code',
      // Playwright starts the servers one after another, so the backend above
      // has already built dist.
      command: 'pnpm --filter @open-lang/backend exec node dist/main.js',
      url: `${INVITED_BACKEND_URL}/api/health`,
      env: {
        ...backendEnv,
        PORT: INVITED_BACKEND_PORT,
        INGEST_QUEUE_PREFIX: `${INGEST_QUEUE_PREFIX}-invited`,
        INVITE_CODE: process.env.E2E_INVITE_CODE,
        PUBLIC_URL: INVITED_FRONTEND_URL,
        GOOGLE_SIGN_IN_CLIENT_ID: 'e2e-google-client',
        GOOGLE_SIGN_IN_CLIENT_SECRET: 'e2e-google-secret',
        // Answers the backend's requests to Google (tests/google.ts).
        NODE_OPTIONS: `--import ${pathToFileURL(path.join(import.meta.dirname, 'fixtures', 'fake-google.ts')).href}`,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: 'frontend with an invite code',
      command: `pnpm --filter @open-lang/frontend build && pnpm --filter @open-lang/frontend exec vite preview --port ${INVITED_FRONTEND_PORT}`,
      url: INVITED_FRONTEND_URL,
      env: { BACKEND_URL: INVITED_BACKEND_URL, VITE_INVITE_REQUIRED: 'true' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
