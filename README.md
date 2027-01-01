# Open Lang

A web app where a person talks out loud with an AI voice Agent from the browser. It is a pnpm monorepo with five packages: `frontend` (React), `backend` (NestJS), `agent` (LiveKit Agents for Node), `shared` (contracts) and `e2e` (Playwright). A self-hosted LiveKit server runs in Docker. See `GLOSSARY.md` for the vocabulary and `docs/adr/` for the decisions.

## Getting started

Use Node 24 (`.nvmrc`) and pnpm 10 (`corepack enable pnpm`), then:

```sh
pnpm install                        # also generates the Prisma client
cp .env.example .env
cp apps/backend/.env.example apps/backend/.env   # then set JWT_SECRET (openssl rand -base64 48), AGENT_API_KEY and SEED_ADMIN_PASSWORD
cp apps/agent/.env.example apps/agent/.env       # then set the same AGENT_API_KEY
cp apps/frontend/.env.example apps/frontend/.env
docker compose up --detach --wait   # the LiveKit server, Postgres and Redis
pnpm db:migrate                     # creates the tables
pnpm db:seed                        # creates the first Admin
pnpm dev                            # frontend, backend and Agent
```

Open http://localhost:5173 and register, or sign in as the first Admin (`SEED_ADMIN_EMAIL`) to manage Users. If another Postgres already uses port 5432, set `POSTGRES_PORT` in `.env` and the same port in `DATABASE_URL` in `apps/backend/.env`. The same goes for Redis on port 6379: set `REDIS_PORT` in `.env` and the same port in `REDIS_URL` in `apps/backend/.env`.

Redis holds the queue through which the backend saves the Agent's Notes and the end of a Conversation. The backend refuses to start without `REDIS_URL`. Several git worktrees share one Compose Redis, so `INGEST_QUEUE_PREFIX` (optional, default `open-lang`) names a checkout's queue apart from the others; the end-to-end tests set a unique one on every run. Notes stay in order only while the backend runs as one instance, because the worker that saves them runs inside the API process. Run one backend replica, and stop the old backend before you start the new one instead of rolling the update; splitting the worker into its own process is a later step.

The Agent sends the transcript of each Conversation to the backend at `BACKEND_URL` (see `apps/agent/.env.example`; the default is `http://localhost:3000`). It authenticates with `AGENT_API_KEY`: set the same value in `apps/backend/.env` and `apps/agent/.env` (`openssl rand -base64 48` makes one). Both refuse to start without it.

The example Agent config uses the `fake` Provider, which needs no API key and stays silent. To talk with the Agent, set `REALTIME_PROVIDER` in `apps/agent/.env` to `openai` with `OPENAI_API_KEY`, or to `google` with `GOOGLE_API_KEY` or Vertex AI (see `apps/agent/.env.example`). To try Pipeline mode instead, set `AGENT_MODE=pipeline` and choose `openai` or `google` for each of `STT_PROVIDER`, `LLM_PROVIDER` and `TTS_PROVIDER`; the Providers may be mixed. The Agent refuses to start, naming the variable, when its configuration is invalid.

The backend writes each Conversation's Report with the model `REPORT_PROVIDER` names in `apps/backend/.env`: `fake` (the default) gives canned Reports with no API key. Set it to `openai` with `OPENAI_API_KEY`, or to `google` with `GOOGLE_API_KEY`; `REPORT_MODEL` picks the Provider's model, and blank uses its default (see `apps/backend/.env.example`). In the same way, `LEARNER_PROVIDER` names the model that judges what the User recalled of the items the tutor taught (`fake`, the default, judges nothing), and `LEARNER_MODEL` picks its model. The backend refuses to start without the key of a chosen Provider.

Meetings come in two kinds. Phiên dịch (`/interpret`) interprets between a Member and a foreign customer in the same room. Ghi chép (`/meetings`) listens without a word, answers the Member's questions, and completes their notes afterwards. `MEETING_PROVIDER` in `apps/backend/.env` turns both on: `off` (the default), `fake` (canned lines and minutes, no API key) or `google` (Gemini Live; the browser talks to Gemini directly with single-use tokens from the backend). `google` needs `MEETING_GOOGLE_API_KEY`, or else uses `GOOGLE_API_KEY`. Google may use what it gets on its free tier to improve its products, so real Meetings need the key of a paid project.

## Commands

| Command                                 | What it does                                                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                              | Runs the frontend, backend and Agent with hot reload.                                                                                                     |
| `pnpm test`                             | Runs every fast test with coverage. Needs Docker for the backend's Postgres and Redis (Testcontainers), but no keys and no LiveKit.                       |
| `pnpm test:e2e`                         | Runs the end-to-end smoke test against Docker Compose.                                                                                                    |
| `pnpm test:live`                        | Runs the live Agent and backend model tests against real Providers; each is skipped without its key.                                                      |
| `pnpm db:migrate`                       | Regenerates the Prisma client and runs `prisma migrate dev`: applies migrations, and creates one after a schema change (`pnpm db:migrate --name <name>`). |
| `pnpm db:seed`                          | Creates the first Admin from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `apps/backend/.env`. Does nothing once an Admin exists.                      |
| `pnpm check`                            | Format check, lint, typecheck and tests.                                                                                                                  |
| `pnpm sonar:up`, `sonar:setup`, `sonar` | The local SonarQube quality gate.                                                                                                                         |

On every push, GitHub Actions runs `pnpm check` and the end-to-end tests (`.github/workflows/tests.yml`). `pnpm test:e2e` needs ports 3000, 5173 and 8081, so stop `pnpm dev` before you run it.

## Deploying

The app runs on free plans (Vercel, Render, LiveKit Cloud, Neon, Upstash). See [docs/deploy.md](docs/deploy.md).

## Quality gates

Every change passes three layers of checks: a hook on every edit, `pnpm check` on every commit, and the SonarQube gate on every ticket. Only a human may mark a SonarQube Security Hotspot as safe. See [docs/quality-gates.md](docs/quality-gates.md) and `CODING_STANDARDS.md`.
