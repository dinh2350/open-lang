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
}

/**
 * Reads the frontend's settings. Throws an error naming every bad variable,
 * so the app refuses to start.
 */
export function loadFrontendConfig(env: Environment): FrontendConfig {
  const { VITE_AGENT_JOIN_TIMEOUT_MS, VITE_INVITE_REQUIRED } = parseEnv(
    frontendEnvSchema,
    env,
    'Invalid frontend settings',
  );
  return {
    agentJoinTimeoutMilliseconds: VITE_AGENT_JOIN_TIMEOUT_MS,
    isInviteRequired: VITE_INVITE_REQUIRED === 'true',
  };
}
