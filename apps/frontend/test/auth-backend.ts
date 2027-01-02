import {
  ACCOUNT_LOCKED,
  changeSettingsRequestSchema,
  type ChangeSettingsRequest,
  type CharacterId,
  DEFAULT_CHARACTER,
  type PendingIdentity,
  registerRequestSchema,
  type Role,
  signInRequestSchema,
  type SocialProvider,
  socialRegisterRequestSchema,
  type User,
} from '@open-lang/shared';
import { http, HttpResponse } from 'msw';

/** The message the backend gives a Locked User with its `403`. */
export const ACCOUNT_LOCKED_MESSAGE =
  'Tài khoản của bạn đang bị khoá. Hãy nhờ Admin mở khoá.';

const AUTH_TOKEN_LIFETIME_MILLISECONDS = 15 * 60_000;
const REFRESH_TOKEN_LIFETIME_MILLISECONDS = 7 * 24 * 60 * 60_000;

interface Account {
  readonly user: User;
  readonly password: string;
  readonly locked: boolean;
}

interface RefreshToken {
  readonly email: string;
  readonly expiresAt: number;
  revoked: boolean;
  rotated: boolean;
}

const accounts = new Map<string, Account>();
const issuedAuthTokens: string[] = [];
const authTokenExpiries = new Map<string, number>();
/** The email of the User each Auth Token was issued to. */
const authTokenOwners = new Map<string, string>();
const refreshTokens = new Map<string, RefreshToken>();
const authRequests: string[] = [];
const savedSettings: ChangeSettingsRequest[] = [];
let refreshes = 0;
let offered: readonly SocialProvider[] = [];
let pendingIdentity: PendingIdentity | null = null;
const linked: string[] = [];

/**
 * The refresh cookie the browser holds. The fetch that jsdom tests use
 * keeps no cookies, so the fake backend keeps the browser's cookie too.
 */
let refreshCookie: string | null = null;

/** The backend already has this User, as if they had registered earlier. */
export function backendHasUser(
  email: string,
  password: string,
  role: Role = 'member',
): User {
  const user: User = {
    id: `user-${String(accounts.size + 1)}`,
    email,
    role,
    character: DEFAULT_CHARACTER,
    // Most tests are not about the questions that lead to a path.
    learningPath: 'work',
    selfLevel: null,
  };
  accounts.set(email, { user, password, locked: false });
  return user;
}

function issueRefreshCookie(email: string): void {
  refreshCookie = `refresh-token-${String(refreshTokens.size + 1)}`;
  refreshTokens.set(refreshCookie, {
    email,
    expiresAt: Date.now() + REFRESH_TOKEN_LIFETIME_MILLISECONDS,
    revoked: false,
    rotated: false,
  });
}

/**
 * The User signed in in this browser earlier, so the browser holds their
 * refresh cookie.
 */
export function browserIsSignedInAs(
  email: string,
  password: string,
  role: Role = 'member',
): User {
  const user = backendHasUser(email, password, role);
  issueRefreshCookie(email);
  return user;
}

/** The backend has the keys of these providers. */
export function backendOffers(...providers: readonly SocialProvider[]): void {
  offered = providers;
}

/**
 * The person agreed on the provider's page, and it says who they are.
 * `waysIn` is how the account with that email signs in: with a password when
 * the backend has it, unless the test says otherwise.
 */
export function providerVouchesFor({
  waysIn,
  ...identity
}: Omit<PendingIdentity, 'waysIn'> & Partial<PendingIdentity>): void {
  const hasAccount = accounts.has(identity.email ?? '');
  pendingIdentity = {
    ...identity,
    waysIn: waysIn ?? (hasAccount ? ['password'] : []),
  };
}

/** The emails of the Users an identity was linked to. */
export function identitiesLinked(): readonly string[] {
  return linked;
}

/** Every User the backend has, in the order they registered. */
export function backendUsers(): readonly User[] {
  return [...accounts.values()].map((account) => account.user);
}

function accountWithId(userId: string): Account | undefined {
  return [...accounts.values()].find((account) => account.user.id === userId);
}

/** Changes a User's Role on the backend. Returns the User, or `undefined` for an unknown id. */
export function changeRoleOnBackend(
  userId: string,
  role: Role,
): User | undefined {
  const account = accountWithId(userId);
  if (account === undefined) {
    return undefined;
  }
  const user = { ...account.user, role };
  accounts.set(user.email, { ...account, user });
  return user;
}

/**
 * Locks or unlocks a User on the backend. Locking revokes every refresh
 * token of that User. Returns the User, or `undefined` for an unknown id.
 */
export function changeLockedOnBackend(
  userId: string,
  locked: boolean,
): User | undefined {
  const account = accountWithId(userId);
  if (account === undefined) {
    return undefined;
  }
  accounts.set(account.user.email, { ...account, locked });
  if (locked) {
    revokeEveryRefreshTokenOf(account.user.email);
  }
  return account.user;
}

/** Whether the User with this email is locked on the backend. */
export function isLockedOnBackend(email: string): boolean {
  return accounts.get(email)?.locked === true;
}

/**
 * Sets a new password for a User on the backend, which revokes every
 * refresh token of that User. Returns the User, or `undefined` for an
 * unknown id.
 */
export function setPasswordOnBackend(
  userId: string,
  password: string,
): User | undefined {
  const account = accountWithId(userId);
  if (account === undefined) {
    return undefined;
  }
  accounts.set(account.user.email, { ...account, password });
  revokeEveryRefreshTokenOf(account.user.email);
  return account.user;
}

/** The password the User with this email signs in with. */
export function passwordOnBackend(email: string): string | undefined {
  return accounts.get(email)?.password;
}

/** The emails of every User the backend has, in the order they registered. */
export function registeredEmails(): readonly string[] {
  return [...accounts.keys()];
}

/** The Auth Tokens the backend issued in the current test, oldest first. */
export function authTokensIssued(): readonly string[] {
  return issuedAuthTokens;
}

/** The paths of the register and sign-in requests the backend received. */
export function authRequestsReceived(): readonly string[] {
  return authRequests;
}

/** The characters the backend was asked to keep, oldest first. */
export function charactersSaved(): readonly CharacterId[] {
  return savedSettings.flatMap(({ character }) => character ?? []);
}

/** Every change of settings the backend was asked to keep, oldest first. */
export function settingsSaved(): readonly ChangeSettingsRequest[] {
  return savedSettings;
}

/** The User has not chosen a learning path yet, as one who just registered. */
export function hasNoPath(email: string): void {
  const account = accounts.get(email);
  if (account === undefined) throw new Error(`There is no User ${email}.`);
  const user = { ...account.user, learningPath: null };
  accounts.set(email, { ...account, user });
}

/** How many refresh requests the backend received. */
export function refreshesRequested(): number {
  return refreshes;
}

/** The backend's answer to a Locked User: `403` with the account locked error code. */
function accountLockedResponse() {
  return HttpResponse.json(
    {
      statusCode: 403,
      error: 'Forbidden',
      errorCode: ACCOUNT_LOCKED,
      message: ACCOUNT_LOCKED_MESSAGE,
    },
    { status: 403 },
  );
}

/**
 * What the backend's authentication guard answers to an `Authorization`
 * header: `401` unless it holds an Auth Token this backend issued less than
 * 15 minutes ago, and `403` when that Auth Token's User is locked. Resolves
 * to `undefined` when the request may go through.
 */
export function refusalOfAuthorization(
  authorization: string,
): Response | undefined {
  const authToken = /^Bearer (\S+)$/.exec(authorization)?.[1] ?? '';
  if ((authTokenExpiries.get(authToken) ?? 0) <= Date.now()) {
    return errorResponse(401, 'Unauthorized');
  }
  const owner = accounts.get(authTokenOwners.get(authToken) ?? '');
  return owner?.locked === true ? accountLockedResponse() : undefined;
}

/** The email of the User an `Authorization` header's Auth Token was issued to. */
export function emailOfAuthorization(
  authorization: string | null,
): string | undefined {
  const authToken = /^Bearer (\S+)$/.exec(authorization ?? '')?.[1] ?? '';
  return authTokenOwners.get(authToken);
}

export function resetAuthBackend(): void {
  accounts.clear();
  issuedAuthTokens.length = 0;
  authTokenExpiries.clear();
  authTokenOwners.clear();
  refreshTokens.clear();
  authRequests.length = 0;
  savedSettings.length = 0;
  refreshes = 0;
  refreshCookie = null;
  offered = [];
  pendingIdentity = null;
  linked.length = 0;
}

/** Issues an Auth Token and sets a new refresh cookie. */
function signedIn(user: User, status: number) {
  const authToken = `auth-token-${String(issuedAuthTokens.length + 1)}`;
  issuedAuthTokens.push(authToken);
  authTokenExpiries.set(
    authToken,
    Date.now() + AUTH_TOKEN_LIFETIME_MILLISECONDS,
  );
  authTokenOwners.set(authToken, user.email);
  issueRefreshCookie(user.email);
  return HttpResponse.json({ authToken, user }, { status });
}

function errorResponse(status: number, message: string) {
  return HttpResponse.json({ statusCode: status, message }, { status });
}

function revokeEveryRefreshTokenOf(email: string): void {
  for (const refreshToken of refreshTokens.values()) {
    if (refreshToken.email === email) {
      refreshToken.revoked = true;
    }
  }
}

/** The backend's auth endpoints, with its rules for each. */
export const authHandlers = [
  http.post('/api/auth/register', async ({ request }) => {
    authRequests.push('/api/auth/register');
    const { email, password } = registerRequestSchema.parse(
      await request.json(),
    );
    if (accounts.has(email)) {
      return errorResponse(409, 'Email này đã có tài khoản.');
    }
    return signedIn(backendHasUser(email, password), 201);
  }),
  http.post('/api/auth/sign-in', async ({ request }) => {
    authRequests.push('/api/auth/sign-in');
    const { email, password } = signInRequestSchema.parse(await request.json());
    const account = accounts.get(email);
    if (account?.password !== password) {
      return errorResponse(401, 'Sai email hoặc mật khẩu.');
    }
    if (account.locked) {
      return accountLockedResponse();
    }
    return signedIn(account.user, 200);
  }),
  http.get('/api/auth/providers', () =>
    HttpResponse.json({ providers: offered }),
  ),
  http.get('/api/auth/pending-identity', () =>
    pendingIdentity === null
      ? errorResponse(404, 'Đã quá 10 phút. Hãy đăng nhập lại từ đầu.')
      : HttpResponse.json(pendingIdentity),
  ),
  http.post('/api/auth/pending-identity/register', async ({ request }) => {
    const body = socialRegisterRequestSchema.parse(await request.json());
    const email = pendingIdentity?.email ?? body.email;
    return email === undefined
      ? errorResponse(400, 'Hãy nhập đúng địa chỉ email.')
      : signedIn(backendHasUser(email, ''), 201);
  }),
  http.post('/api/auth/pending-identity/link', async ({ request }) => {
    const { email, password } = signInRequestSchema.parse(await request.json());
    const account = accounts.get(email);
    if (account?.password !== password) {
      return errorResponse(401, 'Sai email hoặc mật khẩu.');
    }
    linked.push(email);
    return signedIn(account.user, 200);
  }),
  http.post('/api/auth/refresh', () => {
    refreshes += 1;
    const current =
      refreshCookie === null ? undefined : refreshTokens.get(refreshCookie);
    if (current?.rotated === true) {
      // Used twice, so stolen: the User bị đăng xuất ở mọi nơi.
      revokeEveryRefreshTokenOf(current.email);
    }
    const account = current && accounts.get(current.email);
    if (
      current === undefined ||
      account === undefined ||
      account.locked ||
      current.revoked ||
      current.expiresAt <= Date.now()
    ) {
      return errorResponse(401, 'Unauthorized');
    }
    current.revoked = true;
    current.rotated = true;
    return signedIn(account.user, 200);
  }),
  http.patch('/api/auth/me', async ({ request }) => {
    const authorization = request.headers.get('Authorization');
    const refusal = refusalOfAuthorization(authorization ?? '');
    const account = accounts.get(emailOfAuthorization(authorization) ?? '');
    if (refusal !== undefined || account === undefined) {
      return refusal ?? errorResponse(401, 'Unauthorized');
    }
    const settings = changeSettingsRequestSchema.parse(await request.json());
    savedSettings.push(settings);
    const user = { ...account.user, ...settings };
    accounts.set(user.email, { ...account, user });
    return HttpResponse.json(user);
  }),
  http.post('/api/auth/sign-out', () => {
    const current =
      refreshCookie === null ? undefined : refreshTokens.get(refreshCookie);
    if (current !== undefined) {
      current.revoked = true;
    }
    refreshCookie = null;
    return new HttpResponse(null, { status: 204 });
  }),
];
