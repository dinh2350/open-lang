import {
  type AuthResponse,
  type PendingIdentity,
  pendingIdentitySchema,
  type SignInRequest,
  type SocialProvider,
  socialProvidersResponseSchema,
  type SocialRegisterRequest,
} from '@open-lang/shared';
import { requestAuthResponse, refusalOf } from './auth-api';

export const PROVIDER_NAMES: Readonly<Record<SocialProvider, string>> = {
  google: 'Google',
  facebook: 'Facebook',
};

const PENDING_IDENTITY = '/api/auth/pending-identity';

/** The providers the backend has keys for. */
export async function fetchProviders(): Promise<SocialProvider[]> {
  const response = await fetch('/api/auth/providers');
  if (!response.ok) throw await refusalOf(response);
  return socialProvidersResponseSchema.parse(await response.json()).providers;
}

/** Who the provider said the person in this browser is. */
export async function fetchPendingIdentity(): Promise<PendingIdentity> {
  const response = await fetch(PENDING_IDENTITY);
  if (!response.ok) throw await refusalOf(response);
  return pendingIdentitySchema.parse(await response.json());
}

/** Makes an account the provider signs in to, and signs the person in. */
export function registerIdentity(
  request: SocialRegisterRequest,
): Promise<AuthResponse> {
  return requestAuthResponse(`${PENDING_IDENTITY}/register`, request);
}

/** Lets the provider sign in to the account with this password too. */
export function linkIdentity(
  credentials: SignInRequest,
): Promise<AuthResponse> {
  return requestAuthResponse(`${PENDING_IDENTITY}/link`, credentials);
}
