import { describe, expect, it } from 'vitest';
import { backendEnvSchema, seedEnvSchema } from '../src/config/env.schema.js';
import { testEnv } from './support/test-app.js';

type Env = Record<string, string | undefined>;

/** The names of the variables the schema rejects, or none when it accepts. */
function rejectedVariables(
  schema: typeof backendEnvSchema,
  env: Env,
): string[] {
  const result = schema.safeParse(env);
  return result.success
    ? []
    : result.error.issues.map((issue) => String(issue.path[0]));
}

const without = (name: string): Env =>
  Object.fromEntries(Object.entries(testEnv).filter(([key]) => key !== name));

describe('The backend environment schema', () => {
  it('accepts a complete environment and defaults PORT to 3000', () => {
    expect(backendEnvSchema.parse(testEnv).PORT).toBe(3000);
  });

  it('reads PORT as a number', () => {
    expect(backendEnvSchema.parse({ ...testEnv, PORT: '8080' }).PORT).toBe(
      8080,
    );
  });

  it('ignores variables it does not declare', () => {
    expect(
      rejectedVariables(backendEnvSchema, { ...testEnv, PATH: '/bin' }),
    ).toEqual([]);
  });

  it.each(Object.keys(testEnv))(
    'rejects an environment without %s, naming it',
    (name) => {
      expect(rejectedVariables(backendEnvSchema, without(name))).toEqual([
        name,
      ]);
    },
  );

  it('accepts a redis URL and a rediss URL', () => {
    for (const url of ['redis://localhost:6379', 'rediss://redis.test:6380']) {
      expect(
        backendEnvSchema.parse({ ...testEnv, REDIS_URL: url }).REDIS_URL,
      ).toBe(url);
    }
  });

  it('rejects a REDIS_URL that is not a Redis URL', () => {
    expect(
      rejectedVariables(backendEnvSchema, {
        ...testEnv,
        REDIS_URL: 'http://localhost',
      }),
    ).toEqual(['REDIS_URL']);
  });

  it('takes an INVITE_CODE of at least 12 characters, and a blank one as unset', () => {
    const inviteCodeFrom = (INVITE_CODE: string) =>
      backendEnvSchema.parse({ ...testEnv, INVITE_CODE }).INVITE_CODE;

    expect(inviteCodeFrom('abcdefghijkl')).toBe('abcdefghijkl');
    expect(inviteCodeFrom('')).toBeUndefined();
    expect(
      rejectedVariables(backendEnvSchema, {
        ...testEnv,
        INVITE_CODE: 'abcdefghijk',
      }),
    ).toEqual(['INVITE_CODE']);
  });

  it('takes TRUST_PROXY_HOPS as a positive whole number, and a blank one as unset', () => {
    const hopsFrom = (TRUST_PROXY_HOPS: string) =>
      backendEnvSchema.parse({ ...testEnv, TRUST_PROXY_HOPS }).TRUST_PROXY_HOPS;

    expect(hopsFrom('2')).toBe(2);
    expect(hopsFrom('')).toBeUndefined();
    for (const hops of ['0', '1.5', 'true']) {
      expect(
        rejectedVariables(backendEnvSchema, {
          ...testEnv,
          TRUST_PROXY_HOPS: hops,
        }),
      ).toEqual(['TRUST_PROXY_HOPS']);
    }
  });

  it.each([
    ['GOOGLE_SIGN_IN_CLIENT_ID', 'GOOGLE_SIGN_IN_CLIENT_SECRET'],
    ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
  ])('takes %s and %s together, and with a PUBLIC_URL', (id, secret) => {
    const rejectedFor = (env: Env) =>
      rejectedVariables(backendEnvSchema, { ...testEnv, ...env });
    const PUBLIC_URL = 'https://open-lang.test';

    expect(rejectedFor({ [id]: '', [secret]: '', PUBLIC_URL: '' })).toEqual([]);
    expect(rejectedFor({ [id]: 'a', [secret]: 'b', PUBLIC_URL })).toEqual([]);
    expect(rejectedFor({ [id]: 'a', PUBLIC_URL })).toEqual([secret]);
    expect(rejectedFor({ [secret]: 'b', PUBLIC_URL })).toEqual([id]);
    expect(rejectedFor({ [id]: 'a', [secret]: 'b' })).toEqual(['PUBLIC_URL']);
  });

  it('reads a blank INGEST_QUEUE_PREFIX as unset', () => {
    expect(
      backendEnvSchema.parse({ ...testEnv, INGEST_QUEUE_PREFIX: '' })
        .INGEST_QUEUE_PREFIX,
    ).toBeUndefined();
    expect(backendEnvSchema.parse(testEnv).INGEST_QUEUE_PREFIX).toBeUndefined();
    expect(
      backendEnvSchema.parse({ ...testEnv, INGEST_QUEUE_PREFIX: 'e2e-run' })
        .INGEST_QUEUE_PREFIX,
    ).toBe('e2e-run');
  });

  it('requires AGENT_API_KEY of at least 32 characters', () => {
    const rejectedFor = (key: string) =>
      rejectedVariables(backendEnvSchema, { ...testEnv, AGENT_API_KEY: key });

    expect(rejectedFor('x'.repeat(31))).toEqual(['AGENT_API_KEY']);
    expect(rejectedFor('')).toEqual(['AGENT_API_KEY']);
    expect(rejectedFor('x'.repeat(32))).toEqual([]);
  });

  it('defaults REPORT_PROVIDER to fake and rejects an unknown provider', () => {
    expect(backendEnvSchema.parse(testEnv).REPORT_PROVIDER).toBe('fake');
    expect(
      rejectedVariables(backendEnvSchema, {
        ...testEnv,
        REPORT_PROVIDER: 'nope',
      }),
    ).toEqual(['REPORT_PROVIDER']);
  });

  describe('REPORT_PROVIDER keys', () => {
    const rejectedFor = (env: Env) =>
      rejectedVariables(backendEnvSchema, { ...testEnv, ...env });

    it('requires OPENAI_API_KEY when REPORT_PROVIDER is openai', () => {
      expect(rejectedFor({ REPORT_PROVIDER: 'openai' })).toEqual([
        'OPENAI_API_KEY',
      ]);
      expect(
        rejectedFor({ REPORT_PROVIDER: 'openai', OPENAI_API_KEY: '' }),
      ).toEqual(['OPENAI_API_KEY']);
      expect(
        rejectedFor({ REPORT_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test' }),
      ).toEqual([]);
    });

    it('requires GOOGLE_API_KEY when REPORT_PROVIDER is google', () => {
      expect(rejectedFor({ REPORT_PROVIDER: 'google' })).toEqual([
        'GOOGLE_API_KEY',
      ]);
      expect(
        rejectedFor({ REPORT_PROVIDER: 'google', GOOGLE_API_KEY: '' }),
      ).toEqual(['GOOGLE_API_KEY']);
      expect(
        rejectedFor({ REPORT_PROVIDER: 'google', GOOGLE_API_KEY: 'g-test' }),
      ).toEqual([]);
    });

    it('needs no key for fake', () => {
      expect(rejectedFor({ REPORT_PROVIDER: 'fake' })).toEqual([]);
      expect(
        rejectedFor({ REPORT_PROVIDER: 'fake', OPENAI_API_KEY: '' }),
      ).toEqual([]);
    });

    it('names the variable and the provider in the message', () => {
      const result = backendEnvSchema.safeParse({
        ...testEnv,
        REPORT_PROVIDER: 'openai',
      });

      expect(result.success ? '' : result.error.issues[0]?.message).toBe(
        'OPENAI_API_KEY is required when REPORT_PROVIDER is "openai"',
      );
    });

    it('treats a blank REPORT_MODEL as unset', () => {
      expect(
        backendEnvSchema.parse({ ...testEnv, REPORT_MODEL: '' }).REPORT_MODEL,
      ).toBeUndefined();
      expect(
        backendEnvSchema.parse({ ...testEnv, REPORT_MODEL: 'm' }).REPORT_MODEL,
      ).toBe('m');
    });
  });

  it('defaults LEARNER_PROVIDER to fake and rejects an unknown provider', () => {
    expect(backendEnvSchema.parse(testEnv).LEARNER_PROVIDER).toBe('fake');
    expect(
      rejectedVariables(backendEnvSchema, {
        ...testEnv,
        LEARNER_PROVIDER: 'nope',
      }),
    ).toEqual(['LEARNER_PROVIDER']);
  });

  it('leaves Meetings off unless MEETING_PROVIDER says otherwise', () => {
    expect(backendEnvSchema.parse(testEnv).MEETING_PROVIDER).toBe('off');
  });

  it('takes either Google key for Meetings, and needs one', () => {
    const rejectedFor = (env: Env) =>
      rejectedVariables(backendEnvSchema, {
        ...testEnv,
        MEETING_PROVIDER: 'google',
        ...env,
      });

    expect(rejectedFor({ MEETING_GOOGLE_API_KEY: '' })).toEqual([
      'MEETING_GOOGLE_API_KEY',
    ]);
    expect(rejectedFor({ MEETING_GOOGLE_API_KEY: 'paid' })).toEqual([]);
    expect(rejectedFor({ GOOGLE_API_KEY: 'lessons' })).toEqual([]);
  });

  describe('LEARNER_PROVIDER keys', () => {
    const rejectedFor = (env: Env) =>
      rejectedVariables(backendEnvSchema, { ...testEnv, ...env });

    it('requires OPENAI_API_KEY when LEARNER_PROVIDER is openai', () => {
      expect(rejectedFor({ LEARNER_PROVIDER: 'openai' })).toEqual([
        'OPENAI_API_KEY',
      ]);
      expect(
        rejectedFor({ LEARNER_PROVIDER: 'openai', OPENAI_API_KEY: '' }),
      ).toEqual(['OPENAI_API_KEY']);
      expect(
        rejectedFor({ LEARNER_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test' }),
      ).toEqual([]);
    });

    it('requires GOOGLE_API_KEY when LEARNER_PROVIDER is google', () => {
      expect(rejectedFor({ LEARNER_PROVIDER: 'google' })).toEqual([
        'GOOGLE_API_KEY',
      ]);
      expect(
        rejectedFor({ LEARNER_PROVIDER: 'google', GOOGLE_API_KEY: '' }),
      ).toEqual(['GOOGLE_API_KEY']);
      expect(
        rejectedFor({ LEARNER_PROVIDER: 'google', GOOGLE_API_KEY: 'g-test' }),
      ).toEqual([]);
    });

    it('needs no key for fake', () => {
      expect(rejectedFor({ LEARNER_PROVIDER: 'fake' })).toEqual([]);
    });

    it('checks the key of each provider on its own', () => {
      // The Report provider's key does not cover the learner provider's.
      expect(
        rejectedFor({
          REPORT_PROVIDER: 'google',
          GOOGLE_API_KEY: 'g-test',
          LEARNER_PROVIDER: 'openai',
        }),
      ).toEqual(['OPENAI_API_KEY']);
      expect(
        rejectedFor({
          REPORT_PROVIDER: 'openai',
          LEARNER_PROVIDER: 'google',
          OPENAI_API_KEY: 'sk-test',
        }),
      ).toEqual(['GOOGLE_API_KEY']);
    });

    it('names the variable and the provider in the message', () => {
      const result = backendEnvSchema.safeParse({
        ...testEnv,
        LEARNER_PROVIDER: 'google',
      });

      expect(result.success ? '' : result.error.issues[0]?.message).toBe(
        'GOOGLE_API_KEY is required when LEARNER_PROVIDER is "google"',
      );
    });

    it('treats a blank LEARNER_MODEL as unset', () => {
      expect(
        backendEnvSchema.parse({ ...testEnv, LEARNER_MODEL: '' }).LEARNER_MODEL,
      ).toBeUndefined();
      expect(
        backendEnvSchema.parse({ ...testEnv, LEARNER_MODEL: 'm' })
          .LEARNER_MODEL,
      ).toBe('m');
    });
  });

  it.each([
    [
      'a blank JWT_SECRET, as in .env.example',
      { JWT_SECRET: '' },
      'JWT_SECRET',
    ],
    [
      'a JWT_SECRET of 31 characters',
      { JWT_SECRET: 'x'.repeat(31) },
      'JWT_SECRET',
    ],
    ['a PORT that is not a number', { PORT: 'abc' }, 'PORT'],
    ['a PORT of zero', { PORT: '0' }, 'PORT'],
    [
      'a LIVEKIT_URL that is not a WebSocket URL',
      { LIVEKIT_URL: 'https://livekit.test' },
      'LIVEKIT_URL',
    ],
    [
      'a DATABASE_URL that is not a Postgres URL',
      { DATABASE_URL: 'mysql://localhost/open_lang' },
      'DATABASE_URL',
    ],
  ])('rejects %s, naming it', (_case, override, name) => {
    expect(
      rejectedVariables(backendEnvSchema, { ...testEnv, ...override }),
    ).toEqual([name]);
  });
});

describe('The seed environment schema', () => {
  it('accepts DATABASE_URL alone', () => {
    expect(
      seedEnvSchema.safeParse({ DATABASE_URL: testEnv.DATABASE_URL }).success,
    ).toBe(true);
  });

  it('accepts blank SEED_ADMIN_ variables, which only matter when no Admin exists', () => {
    expect(
      seedEnvSchema.safeParse({
        DATABASE_URL: testEnv.DATABASE_URL,
        SEED_ADMIN_EMAIL: '',
        SEED_ADMIN_PASSWORD: '',
      }).success,
    ).toBe(true);
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(seedEnvSchema.safeParse({}).success).toBe(false);
  });
});
