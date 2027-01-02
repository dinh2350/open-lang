import { interpreterKindSchema, liveKitEnvSchema } from '@open-lang/shared';
import { z } from 'zod';

const databaseUrl = z.url({ protocol: /^postgres(ql)?$/ });

/** An optional variable whose blank value counts as unset. */
function unsetIfEmpty<Schema extends z.ZodType>(schema: Schema) {
  return z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );
}

/**
 * Every environment variable the backend needs. `@nestjs/config` checks it
 * when the application starts, so a missing or invalid variable stops the
 * backend before it serves anything.
 */
export const backendEnvSchema = liveKitEnvSchema
  .extend({
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: databaseUrl,
    // The Redis server behind the ingest queue (Notes and the end marker).
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    // Names the ingest queue's keys in Redis. Blank counts as unset; the queue
    // then uses `open-lang`. A run-unique prefix keeps worktrees that share one
    // Redis apart.
    INGEST_QUEUE_PREFIX: unsetIfEmpty(z.string()),
    // HS256 needs a key of at least 256 bits.
    JWT_SECRET: z.string().min(32),
    // Registering takes this code. Blank counts as unset: anyone may register.
    INVITE_CODE: unsetIfEmpty(z.string().trim().min(12)),
    // How long a Member may talk with the tutor in a day. Blank counts as
    // unset: as long as they like. An Admin always may.
    DAILY_TALK_MINUTES: unsetIfEmpty(z.coerce.number().int().positive()),
    // Where people open the app, such as https://open-lang.vercel.app. Google
    // and Facebook send them back there.
    PUBLIC_URL: unsetIfEmpty(z.url({ protocol: /^https?$/ })),
    // Each pair turns on signing in with that provider. Blank counts as unset.
    GOOGLE_SIGN_IN_CLIENT_ID: unsetIfEmpty(z.string()),
    GOOGLE_SIGN_IN_CLIENT_SECRET: unsetIfEmpty(z.string()),
    FACEBOOK_APP_ID: unsetIfEmpty(z.string()),
    FACEBOOK_APP_SECRET: unsetIfEmpty(z.string()),
    // How many proxies stand between the browser and the backend, each adding
    // to X-Forwarded-For. Blank counts as unset: only a proxy on this host is
    // trusted.
    TRUST_PROXY_HOPS: unsetIfEmpty(z.coerce.number().int().positive()),
    /** The commit Render built this from; Render sets it itself. */
    RENDER_GIT_COMMIT: unsetIfEmpty(z.string()),
    // The key the Agent sends with each report. Like JWT_SECRET, at least 32
    // characters, so it can't be guessed.
    AGENT_API_KEY: z.string().min(32),
    // Which model writes the Reports. `fake` gives canned answers.
    REPORT_PROVIDER: z.enum(['fake', 'openai', 'google']).default('fake'),
    // The Provider's model; each Provider has a default (see
    // `DEFAULT_REPORT_MODEL`).
    REPORT_MODEL: unsetIfEmpty(z.string()),
    // Which model judges what the User recalled of the learner profile's
    // items. `fake` judges nothing.
    LEARNER_PROVIDER: z.enum(['fake', 'openai', 'google']).default('fake'),
    // The Provider's model; each Provider has a default (see
    // `DEFAULT_LEARNER_MODEL`).
    LEARNER_MODEL: unsetIfEmpty(z.string()),
    // What interprets Meetings and writes their minutes. `off` turns Meetings
    // off; `fake` gives canned lines.
    MEETING_PROVIDER: interpreterKindSchema.default('off'),
    // The model that writes the minutes (see `DEFAULT_MINUTES_MODEL`).
    MEETING_MODEL: unsetIfEmpty(z.string()),
    // A key for Meetings alone, so customers' words can go through a paid
    // project while lessons stay on the free tier. Blank uses GOOGLE_API_KEY.
    MEETING_GOOGLE_API_KEY: unsetIfEmpty(z.string()),
    // Each key is read only when its Provider is chosen. A blank value, as in
    // .env.example, counts as unset.
    OPENAI_API_KEY: unsetIfEmpty(z.string()),
    GOOGLE_API_KEY: unsetIfEmpty(z.string()),
  })
  .check((ctx) => {
    const keys = {
      openai: 'OPENAI_API_KEY',
      google: 'GOOGLE_API_KEY',
    } as const;

    for (const setting of ['REPORT_PROVIDER', 'LEARNER_PROVIDER'] as const) {
      const provider = ctx.value[setting];
      if (provider === 'fake') continue;

      const name = keys[provider];
      if (ctx.value[name] === undefined) {
        ctx.issues.push({
          code: 'custom',
          message: `${name} is required when ${setting} is "${provider}"`,
          path: [name],
          input: ctx.value[name],
        });
      }
    }

    for (const pair of [
      ['GOOGLE_SIGN_IN_CLIENT_ID', 'GOOGLE_SIGN_IN_CLIENT_SECRET'],
      ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    ] as const) {
      const isSet = (name: keyof typeof ctx.value) =>
        ctx.value[name] !== undefined;
      if (!pair.some(isSet)) continue;

      for (const name of [...pair, 'PUBLIC_URL'] as const) {
        if (isSet(name)) continue;
        ctx.issues.push({
          code: 'custom',
          message: `${name} is required with ${pair.join(' and ')}`,
          path: [name],
          input: undefined,
        });
      }
    }

    if (
      ctx.value.MEETING_PROVIDER === 'google' &&
      ctx.value.MEETING_GOOGLE_API_KEY === undefined &&
      ctx.value.GOOGLE_API_KEY === undefined
    ) {
      ctx.issues.push({
        code: 'custom',
        message:
          'MEETING_GOOGLE_API_KEY or GOOGLE_API_KEY is required when MEETING_PROVIDER is "google"',
        path: ['MEETING_GOOGLE_API_KEY'],
        input: undefined,
      });
    }
  });

export type BackendEnv = z.output<typeof backendEnvSchema>;

/** The part of the environment that PrismaService reads. */
export type DatabaseEnv = Pick<BackendEnv, 'DATABASE_URL'>;

/**
 * What `pnpm db:seed` needs at startup: the database. The SEED_ADMIN_
 * variables are checked only when no Admin exists yet (see `first-admin.ts`),
 * so a database that has an Admin needs neither.
 */
export const seedEnvSchema = z.object({
  DATABASE_URL: databaseUrl,
  SEED_ADMIN_EMAIL: z.string().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),
});

export type SeedEnv = z.output<typeof seedEnvSchema>;
