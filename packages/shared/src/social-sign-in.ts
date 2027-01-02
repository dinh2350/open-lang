import { z } from 'zod';
import { emailSchema } from './auth.ts';

/** Who a person can sign in with instead of a password, in the order to offer them. */
export const SOCIAL_PROVIDERS = ['google', 'facebook'] as const;

export const socialProviderSchema = z.enum(SOCIAL_PROVIDERS);

export type SocialProvider = z.infer<typeof socialProviderSchema>;

/** Body of the response that lists the providers the backend has keys for. */
export const socialProvidersResponseSchema = z.object({
  providers: z.array(socialProviderSchema),
});

/**
 * Why a provider did not sign the person in: the `error` in the address of the
 * sign-in page they are sent back to.
 */
export const socialSignInErrorSchema = z.enum([
  'cancelled',
  'failed',
  'locked',
]);

export type SocialSignInError = z.infer<typeof socialSignInErrorSchema>;

/** Someone a provider vouches for who has no account yet, as far as we know. */
export const pendingIdentitySchema = z.object({
  provider: socialProviderSchema,
  /** Null when the provider gave none; the person then types one. */
  email: z.string().nullable(),
  /** How the account with this email signs in; empty when there is none. */
  waysIn: z.array(z.enum(['password', ...SOCIAL_PROVIDERS])),
});

export type PendingIdentity = z.infer<typeof pendingIdentitySchema>;

/** Body of a request that makes an account for a pending identity. */
export const socialRegisterRequestSchema = z.object({
  /** Read only when the provider gave no email. */
  email: emailSchema.optional(),
  /** The code a person was invited with, for a backend that asks for one. */
  inviteCode: z.string().trim().optional(),
});

export type SocialRegisterRequest = z.input<typeof socialRegisterRequestSchema>;
