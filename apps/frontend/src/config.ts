import { type Environment, parseEnv } from '@open-lang/shared';
import { z } from 'zod';

/** An empty variable, as copied from `.env.example`, counts as not set. */
function unsetIfEmpty(value: unknown): unknown {
  return value === '' ? undefined : value;
}

const frontendEnvSchema = z.object({
  VITE_AGENT_JOIN_TIMEOUT_MS: z.preprocess(
    unsetIfEmpty,
    z.coerce.number().int().positive().default(15_000),
  ),
  VITE_INVITE_REQUIRED: z.preprocess(
    unsetIfEmpty,
    z.enum(['true', 'false']).default('false'),
  ),
  VITE_CONTACT_EMAIL: z.preprocess(unsetIfEmpty, z.email().optional()),
});

/** The frontend's settings, read from Vite's environment when the app loads. */
export interface FrontendConfig {
  /**
   * How long a Conversation waits for the Agent to join and start listening
   * before it shows "Agent unavailable" and ends.
   */
  readonly agentJoinTimeoutMilliseconds: number;
  /** Whether the backend takes an invite code to register (its INVITE_CODE). */
  readonly isInviteRequired: boolean;
  /** Where people write to about their data; the privacy page shows it. */
  readonly contactEmail: string | undefined;
}

/**
 * Reads the frontend's settings. Throws an error naming every bad variable,
 * so the app refuses to start.
 */
export function loadFrontendConfig(env: Environment): FrontendConfig {
  const settings = parseEnv(
    frontendEnvSchema,
    env,
    'Invalid frontend settings',
  );
  return {
    agentJoinTimeoutMilliseconds: settings.VITE_AGENT_JOIN_TIMEOUT_MS,
    isInviteRequired: settings.VITE_INVITE_REQUIRED === 'true',
    contactEmail: settings.VITE_CONTACT_EMAIL,
  };
}
