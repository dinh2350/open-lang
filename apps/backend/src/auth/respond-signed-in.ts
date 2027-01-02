import type { AuthResponse } from '@open-lang/shared';
import type { Response } from 'express';
import type { SignedIn } from './auth.types.js';
import { setRefreshCookie } from './refresh-cookie.js';

/** Sets the refresh cookie and returns the body: the Auth Token and the User. */
export function respondSignedIn(
  response: Response,
  { refreshToken, ...authResponse }: SignedIn,
): AuthResponse {
  setRefreshCookie(response, refreshToken);
  return authResponse;
}
