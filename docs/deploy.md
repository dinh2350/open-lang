# Deploying Open Lang for $0

A closed beta runs on free plans, none of which needs a credit card. The design and its sources are in [the spec](superpowers/specs/2026-12-30-free-deploy-design.html).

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
- `INVITE_CODE` is what a new Member types to register. To shut out people who have the old code, change it on Render; existing Members keep their accounts.
- LiveKit Cloud gives the Agent `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` itself.

## First deploy

1. **Database.** From this machine, with `DATABASE_URL` set to Neon's direct connection, run `pnpm --filter @open-lang/backend db:migrate:deploy`. Then create the first Admin with `pnpm db:seed`.
2. **Backend.** On Render, create a Blueprint from this repository and fill in the values it asks for.
3. **Frontend.** On Vercel, import this repository with `apps/frontend` as the root directory. If Render gave the backend another address than the one in `vercel.json`, change it there first.
4. **Proxies.** `render.yaml` sets `TRUST_PROXY_HOPS` to 4, measured on the live site. To check it, sign in wrongly six times in a minute through Vercel: the sixth gets `429`, and a phone on another network does not. A person who calls the Render address directly can still forge their IP past the limit; a new password guess then costs them only the backend's time.
5. **Agent.** Install the CLI (`brew install livekit-cli`) and sign in (`lk cloud auth`). From the repository root, run `lk agent create --region ap-south` with the secrets `BACKEND_URL` (the Render address), `AGENT_API_KEY`, `GOOGLE_API_KEY`, `AGENT_NAME=open-lang`, `AGENT_MODE=realtime` and `REALTIME_PROVIDER=google`.

The root `package.json` lists `@livekit/agents` only for the LiveKit CLI, which looks for it there before it deploys and can't read pnpm's lockfile.

## Later deploys

1. Apply new migrations from this machine first. The old backend keeps running meanwhile, so a migration must not break it.
2. On Render, press **Manual Deploy**. For about a minute the old and the new backend both run, and the Notes of a Conversation held then may be saved out of order: deploy when nobody is talking.
3. Vercel deploys each push to `main` by itself.
4. When the Agent changed, run `lk agent deploy --project open-lang` from the repository root, on a clean checkout of `main`, then check it with `lk agent status`. `livekit.toml` names the Agent.

## Limits to know

- Render stops the backend after 15 minutes without a request; the next visitor waits about a minute. Do not keep it awake with a pinger: its queue worker would use up Upstash's free commands.
- LiveKit gives 1,000 minutes of Conversation a month, about 16 hours for everyone together, and 5 Conversations at a time. After that, Conversations stop until the next month.
- Adding a card to Upstash or another host can turn on paid use. Leave them without one.
