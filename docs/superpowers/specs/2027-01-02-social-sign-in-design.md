# Sign in with Google and Facebook

The owner asked for it on 2027-01-02 and left every decision to the builder ("research và chọn solution tốt nhất… bạn tự quyết định mọi thứ").

## What a person sees

Under the sign-in and register forms: "Tiếp tục với Google", "Tiếp tục với Facebook". A button shows only when the backend has the keys of that provider.

- **Known account:** they come back signed in.
- **First time:** they have an account at once. Only when an invite code is needed, or Facebook gives no email, a page "Hoàn tất đăng nhập" asks for it.
- **The email already has a password account:** with Google and an address it hosts, they are signed in to it at once (decision 2). Otherwise the page asks for that password once, and links the two.
- **The email belongs to an account made with the other provider:** the page says so and offers that button.
- Cancelled, failed or locked: back on sign-in, with the reason.

## Approaches

| Approach                                                   | Trade-off                                                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Redirect flow on the backend, `openid-client`** (chosen) | One flow for both providers, no third-party script, tokens never reach the browser, keeps our refresh cookie. We own about 400 lines. |
| Each provider's JavaScript button                          | Two SDKs, their scripts on our page, and two different tokens to check.                                                               |
| Better Auth, Auth0 and the like                            | Replaces sessions, locking and invite codes that work and are tested.                                                                 |

`arctic`, the other small library, is deprecated on npm.

## Decisions

1. **The identity is the provider's id** (`sub`, or Facebook's app-scoped `id`), never the email. Google: "you shouldn't use the `email` field … as a unique identifier".
2. **An equal email links by itself only when Google hosts it** (changed on 2027-01-02, after the owner met the page: "login xong phải vào thẳng trang chủ"). Registering does not verify emails, so somebody could register yours first and share the account. Google is authoritative for `@gmail.com` and for a Workspace (`hd`): "you may skip password or other challenge methods". The account then goes to that person: its password is removed and every session ends; an Auth Token already given out lasts its 15 minutes. The password is still asked for with Facebook, which does not say that an address is verified, with any other address at Google, for an Admin, and for an account that already has another provider.
3. **The invite code still applies.** Google and Facebook prove who someone is, not that they were invited.
4. **State between steps is in signed, `HttpOnly` cookies for 10 minutes**, not in a table: the attempt (`SameSite=Lax`, as the provider's redirect comes from another site) and the identity waiting for an account (`Strict`).
5. **State for both; PKCE and a nonce for Google.** Meta's page on the manual flow documents `state` and the secret.
6. **`User.passwordHash` may be null.** Signing in with a password then fails like a wrong one. An Admin can still set one.
7. **`/privacy`** says what is kept and who gets it, and how to have it deleted. Meta requires both.

## Sources (opened 2027-01-02)

- Google: [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [metadata](https://accounts.google.com/.well-known/openid-configuration), [publishing status](https://support.google.com/cloud/answer/15549945), [button](https://developers.google.com/identity/branding-guidelines), [whose email it is](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- Meta: [manual flow](https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow), [`User`](https://developers.facebook.com/docs/graph-api/reference/user/) ("This field will not be returned if no valid email address is available"), [access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels), [data deletion](https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback), [button](https://developers.facebook.com/docs/facebook-login/userexperience)

Meta's page for creating an app lists business verification and App Review as required for Facebook Login (seen 2027-01-02), so its button stays off on the live site. Google works without it. A real Google account registered, cancelled, came back and linked a password account on a local build the same day.

## Not now

Linking or unlinking from a settings page, and deleting one's account from the app.

## Steps and tests

1. Contracts, environment, migration. 2. Backend flow. 3. Buttons, finishing page, privacy page. 4. End to end. 5. `docs/deploy.md`.

- Integration: the real backend and Postgres; only the calls to Google and Meta are faked.
- Frontend: pages against the fake backend.
- End to end: on the production build with an invite code: a new person comes in with Google, signs out, and comes back without a code; a person with a password links Google.
