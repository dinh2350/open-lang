# Deploying Open Lang for $0

The app runs on free plans, none of which needs a credit card. The design and its sources are in [the spec](superpowers/specs/2026-12-30-free-deploy-design.html).

| Part                    | Host                | Configured by                                  |
| ----------------------- | ------------------- | ---------------------------------------------- |
| Frontend                | Vercel (Hobby)      | `apps/frontend/vercel.json`                    |
| Backend                 | Render (Free)       | `render.yaml`, `apps/backend/Dockerfile`       |
| Agent and LiveKit       | LiveKit Cloud Build | `Dockerfile`                                   |
| Postgres                | Neon (Free)         | `DATABASE_URL`, with `sslmode=verify-full`     |
| Redis                   | Upstash (Free)      | `REDIS_URL` (`rediss://`), eviction off        |
| Tutor, Reports, learner | Gemini (free tier)  | `GOOGLE_API_KEY`, on the backend and the Agent |

The browser only talks to Vercel, which passes `/api` on to Render: the refresh cookie is `SameSite=Strict`, so both must share one origin.

## Secrets

Keep the real values in `.env.deploy.local`, which git ignores, and type them in on each host. Never commit one.

- `AGENT_API_KEY` is the same on the backend and the Agent; so is `AGENT_NAME` (`open-lang`).
- Anyone can register. To ask new Members for an invite code, set `INVITE_CODE` (at least 12 characters) on Render and `"VITE_INVITE_REQUIRED": "true"` in `apps/frontend/vercel.json`, then deploy. Existing Members keep their accounts.
- LiveKit Cloud gives the Agent `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` itself.

## First deploy

1. **Database.** From this machine, with `DATABASE_URL` set to Neon's direct connection, run `pnpm --filter @open-lang/backend db:migrate:deploy`. Then create the first Admin with `pnpm db:seed`.
2. **Backend.** On Render, create a Blueprint from this repository and fill in the values it asks for.
3. **Frontend.** On Vercel, import this repository with `apps/frontend` as the root directory. If Render gave the backend another address than the one in `vercel.json`, change it there first.
4. **Proxies.** `render.yaml` sets `TRUST_PROXY_HOPS` to 4, measured on the live site. To check it, sign in wrongly six times in a minute through Vercel: the sixth gets `429`, and a phone on another network does not. A person who calls the Render address directly can still forge their IP past the limit; a new password guess then costs them only the backend's time.
5. **Agent.** Install the CLI (`brew install livekit-cli`) and sign in (`lk cloud auth`). From the repository root, run `lk agent create --region ap-south` with the secrets `BACKEND_URL` (the Render address), `AGENT_API_KEY`, `GOOGLE_API_KEY`, `AGENT_NAME=open-lang`, `AGENT_MODE=realtime` and `REALTIME_PROVIDER=google`.

The root `package.json` lists `@livekit/agents` only for the LiveKit CLI, which looks for it there before it deploys and can't read pnpm's lockfile.

## Later deploys

On GitHub, open **Actions → Deploy → Run workflow**, on `main`, when nobody is talking. Or run `gh workflow run deploy.yml --ref main`.

It checks that Tests passed on that commit, then does one after the other: migrations on Neon, the backend on Render, the Agent on LiveKit Cloud, the frontend on Vercel. A step that fails stops the ones after it; fix the cause, then press **Re-run failed jobs**. Nothing deploys by itself on a push to `main`, Vercel included; Vercel still builds a preview of every other branch.

- The old backend keeps running during a migration, so a migration must not break it.
- For about a minute the old and the new backend both run, and the Notes of a Conversation held then may be saved out of order.
- A Conversation that is running goes on with the old Agent for up to an hour.

### What the workflow needs

The GitHub environment `live` holds these, and only `main` can use it. The repository is public, so never put them in the repository's own secrets, which a workflow of any branch can read.

| Name                                                   | Kind     | Where from                                                                       |
| ------------------------------------------------------ | -------- | -------------------------------------------------------------------------------- |
| `DATABASE_URL`                                         | Secret   | `.env.deploy.local`                                                              |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Secret   | `.env.deploy.local`                                                              |
| `RENDER_DEPLOY_HOOK_URL`                               | Secret   | Render, the backend's Settings, Deploy Hook                                      |
| `VERCEL_TOKEN`                                         | Secret   | Vercel, Account Settings, Tokens: limited to the project `open-lang`; it expires |
| `VERCEL_PROJECT_ID`                                    | Variable | Vercel, the project's Settings, General                                          |
| `VERCEL_ORG_ID`                                        | Variable | Vercel, the team's Settings, General: Team ID                                    |

### By hand, when GitHub is down

1. From this machine, with `DATABASE_URL` set to Neon's direct connection, run `pnpm --filter @open-lang/backend db:migrate:deploy`.
2. On Render, press **Manual Deploy**.
3. Run `lk agent deploy --project open-lang` from the repository root, on a clean checkout of `main`, then check it with `lk agent status`. `livekit.toml` names the Agent.
4. From the repository root, run `npx vercel --prod`.

## Lessons

The lessons live in the database, and their import files in no repository: this one is public, and the lessons follow books under copyright. A new database has no lessons, and Members are told that they are being prepared.

1. **Back up first.** With `DATABASE_URL` set to Neon's direct connection, run `pg_dump "$DATABASE_URL" --format=custom --file=open-lang.dump`, with a `pg_dump` at least as new as Neon's Postgres, and keep the file outside the repository.
2. **Deploy.** The migration `20270102000000_add_catalog` deletes the milestones "Đã học" and "Thành thạo" of the lessons that were in the code, and asks Members the two questions about their path again. Conversations, Notes, Reports, mistakes and the streak stay. The migration after it, `20270102120000_words_sentences_lessons`, keeps what the old backend uses until a later one drops it ([database.md](database.md)).
3. **Import.** Sign in as an Admin, open **Nội dung**, press **Nhập bài từ file** and choose the files. The page says what each would add before it adds it. The files bring the words too, and Members see those of a topic once it has a published lesson. Importing a file again adds only what is new, such as words for lessons that are there.
4. **Publish.** Everything comes in as a draft. Publish a whole path from its menu, or try single lessons first with **Học thử**.

## Turn on signing in with Google and Facebook

Each button shows once its two keys are on Render, next to `PUBLIC_URL=https://open-lang.vercel.app`. One works without the other.

**Google**

1. In the [Google Cloud console](https://console.cloud.google.com/auth/overview), set up the consent screen: audience **External**, and only the scopes `openid` and `email`.
2. Create a client of the type **Web application** with the redirect URI `https://open-lang.vercel.app/api/auth/social/google/callback`. For this machine, add `http://localhost:5173/api/auth/social/google/callback`.
3. Set `GOOGLE_SIGN_IN_CLIENT_ID` and `GOOGLE_SIGN_IN_CLIENT_SECRET` on Render.
4. Publish the app (**In production**). Showing our name and logo on the consent screen needs Google's brand verification, which asks for a domain we own; `vercel.app` is not ours.

**Facebook**

1. On [Meta for Developers](https://developers.facebook.com/apps), create an app that signs people in with Facebook, with the permissions `email` and `public_profile`.
2. Add the redirect URI `https://open-lang.vercel.app/api/auth/social/facebook/callback`.
3. In the basic settings, give `https://open-lang.vercel.app/privacy` as the privacy policy and as the data deletion instructions.
4. Set `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET` on Render.
5. While the app is in development, only people with a role on it can sign in. To let in everybody, ask for Advanced Access to both permissions and switch the app to **Live**. Meta lists business verification and App Review as required for that (its page for creating an app, 2027-01-02). Until then the button fails for everybody else, so leave the two keys out, or accept that. Since 2027-01-02 the live site has them, for the owner and a few friends.

`VITE_CONTACT_EMAIL`, in `apps/frontend/vercel.json`, puts an address on the privacy page. Everybody can read it.

To delete a person's data, delete their row in `User`: the rest goes with it.

## Turn Meetings on

Meetings stay off until Render has `MEETING_PROVIDER=google`. Before setting it:

1. Make a Google API key in a project with billing, and set a budget alert on it. On the free tier Google may use what customers say to improve its products.
2. Set that key as `MEETING_GOOGLE_API_KEY` on Render, next to `MEETING_PROVIDER=google`.

An hour of Phiên dịch costs about $2.50 at most, by Google's list price on 2027-01-01: two sessions, one each way. An hour of Ghi chép costs about $0.40 to listen. The app does not cap how many Meetings a Member holds.

## Limits to know

- Render stops the backend after 15 minutes without a request; the next visitor waits about a minute. Do not keep it awake with a pinger: its queue worker would use up Upstash's free commands.
- LiveKit gives 1,000 minutes of Conversation a month, about 16 hours for everyone together, and 5 Conversations at a time. After that, Conversations stop until the next month. So a Member may talk for 10 minutes a day, and an Admin as long as they like: change `DAILY_TALK_MINUTES` in `render.yaml`, then deploy. Someone with several accounts gets the time of each.
- Adding a card to Upstash or another host can turn on paid use. Leave them without one.
