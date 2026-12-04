# Voice Editing of Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The User asks the tutor, by voice, to delete or change a Note of the Conversation they are in, in any of the four groups. The Notes panel changes at once, and the backend applies the change in order.

**Architecture:** Two new Agent tools, `deleteNote` and `editNote`, do two things without waiting for either: send the change to the User's browser by LiveKit RPC (`notesChanged`), and send it to the backend by HTTP. The browser shows the server's Notes with the pending changes applied on top. The backend puts each Note write (`saveNote`, `editNote`, `deleteNote`) and the end marker into one BullMQ queue on Redis, answers `202`, and one worker applies the jobs in order to Postgres. The rules that find and change a Note live in `@open-lang/shared`, so the browser and the backend agree.

**Tech Stack:** TypeScript, zod, NestJS 12 with `@nestjs/bullmq` and `bullmq` on Redis, Prisma/Postgres, `@livekit/agents` (Node) and `livekit-client` RPC, React with TanStack Query, Vitest with Testcontainers (Postgres and Redis), Playwright.

**Spec:** [docs/superpowers/specs/2026-12-04-voice-note-edit-design.html](../specs/2026-12-04-voice-note-edit-design.html) (in Vietnamese). It is approved. Read it for the evidence behind each decision; this plan argues from it.

## Decisions this plan adds to the spec

The spec leaves these to the builder, or this plan found them in the code:

- **New shared file `note-changes.ts`,** not a bigger `note.ts`, so `note.ts` stays about the Note itself. `normalizeKey` moves there from `apps/backend/src/learner/spacing.ts` with its tests.
- **The backend tests start a throwaway Redis with Testcontainers** (`redis:8-alpine`, the tag `docker-compose.yml` pins), as `global-setup.ts` does for Postgres. Each started test app gets a fresh queue `prefix`, so tests never share jobs. The spec's first wording said Compose; the spec was corrected (commit `6230a55`).
- **Optional env `INGEST_QUEUE_PREFIX`** (default `open-lang`). The e2e run sets a run-unique one, because git worktrees share one Compose stack and so one Redis.
- **Compose Redis keeps its data** (`--appendonly yes`, a volume), so queued jobs survive a Redis restart in development.
- **In-place retries:** `INGEST_TRIES = 3`, `INGEST_RETRY_DELAY_MS = 250`. Only a transient failure is retried; a room with no Conversation is final.
- **A Note route for an unknown room now answers `202`** (before: `404`). The route checks the shape only; the worker logs and drops the job. The Agent never names an unknown room.
- **The tools do not wait.** `deleteNote` and `editNote` start the RPC and the HTTP call and return, so a slow browser or backend never delays the tutor's turn.
- **The pending changes live in the page,** owned by `conversation-session.tsx` and passed to the Notes panel and the badge count.

## Global Constraints

- RPC method name `notesChanged`. Payload: `{"type":"edit","key":{"kind","english"},"changes":{"kind"?,"english"?,"meaning"?,"said"?}}` or `{"type":"delete","key":{"kind","english"}}`. The browser answers `"ok"`, or an `RpcError` of code `2001` for a payload it cannot read (LiveKit reserves 1001–1999).
- Routes: `DELETE` and `PATCH` on `/api/agent/conversations/:roomName/notes`, Agent key only. `DELETE` body `{ kind, english }`; `PATCH` body `{ key: { kind, english }, changes: { kind?, english?, meaning?, said? } }`. `notes` and `end` answer `202`; `turns` keeps `204`.
- Note text fields hold at most 120 characters (`NOTE_LIMITS`). `changes` has at least one field.
- A Note is found by kind and English: an exact match first, then a match after `normalizeKey`; two matches after `normalizeKey` and none exact is `ambiguous`, and nothing changes.
- A change that gives a Note the English of another Note of the same kind (after `normalizeKey`) is a `collision`: nothing changes. A Note that only changes the case of its own English is not a collision.
- A move to Sửa lỗi needs `said`; a move away from Sửa lỗi clears it; a `said` given for another kind is ignored.
- One queue named `ingest`, one worker, `concurrency` 1, BullMQ `attempts` 1 (retries happen in the worker). It holds `saveNote`, `editNote`, `deleteNote` and `end`; `turns` keep their direct route.
- The panel polls every 2000 ms (unchanged). A pending change in the browser is dropped when the server's Notes reflect it, or 10 s (10 000 ms) after it arrived.
- Never log the text of a Note: logs carry the room, the job type and the outcome. Never log the User's words.
- Agent and shared imports end in `.ts`; the backend's end in `.js`; the frontend uses the `@/` alias without an extension.
- Fix the code, never the scanner: no `NOSONAR`, `@ts-ignore`, ESLint or Sonar exclusions, no lowered thresholds (root `CLAUDE.md`). Report a new Security Hotspot and stop. No secret goes into a committed file: `REDIS_URL` comes from the environment and the `.env.example` files hold local sample values only.
- End every commit message with the `Co-Authored-By` trailer the session's attribution rules give.

## Test Strategy

| Scenario                                  | Unit                                                                                                                                  | Integration                                                                                                                                                                                                       | E2E                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Delete a Note by voice; it goes at once   | `findNote finds an exact match before a normalized twin` (T1); `applyPendingChanges removes a deleted Note` (T10)                     | `deleteNote removes the Note and leaves the others` (T3); `DELETE on the notes route answers 202 and the Note is gone once the queue is drained` (T6); `the deleteNote tool sends the HTTP call and the RPC` (T8) | `the tutor deletes a Note: it goes at once` (T13)         |
| The backend is slow; the UI does not wait | `hides a deleted Note at once and keeps it hidden across a poll that still returns it` (T11)                                          | —                                                                                                                                                                                                                 | `a deletion stays hidden while the backend is slow` (T13) |
| Change the meaning or the English         | `changeNote changes the meaning and keeps id, createdAt and the other fields` (T1); `applyPendingChanges edits a Note in place` (T10) | `editNote changes the meaning in place` (T3); `PATCH on the notes route answers 202 and the Note changes in place` (T6); `the editNote tool sends a PATCH and the RPC with only the fields to change` (T8)        | `the tutor edits a Note in place` (T13)                   |
| Move a Note to another group              | `changeNote moves a word to a phrase` (T1); `moves a Note to another group and updates the group counts` (T11)                        | `editNote moves a Note to another kind` (T3)                                                                                                                                                                      | `the tutor moves a Note to another group` (T13)           |
| A change is refused (collision)           | `stillPending drops a change after 10 seconds` (T10); `shows a refused change until it expires` (T11)                                 | `editNote refuses a collision and changes nothing` (T3); `logs a refused job and runs the next` (T5)                                                                                                              | `a refused change goes after 10 seconds` (T13)            |
| Delete or change a Note that is not there | `findNote answers not-found for the same English in another kind` (T1)                                                                | `deleteNote of an unknown Note changes nothing` (T3)                                                                                                                                                              | `a missing Note: nothing else changes` (T13)              |
| Quick changes keep their order            | `serializeNoteWrites keeps the order of the calls` (T7)                                                                               | `a burst of save, edit and delete ends with the Note deleted` (T5)                                                                                                                                                | `an edit then a delete ends deleted` (T13)                |
| Queued jobs survive a restart             | —                                                                                                                                     | `runs jobs added while no worker was running` (T5)                                                                                                                                                                | —                                                         |
| The Report shows the changed Notes        | —                                                                                                                                     | `runs the end job after the Note jobs` (T5)                                                                                                                                                                       | `the Report shows the changed Notes` (T13)                |
| The badge survives a deletion             | `follows the count down: a note that arrives after a deletion still counts` (T9)                                                      | —                                                                                                                                                                                                                 | `the badge still turns on after a deletion` (T13)         |

Why each `—` cell is empty:

- Slow backend, integration: the browser does not talk to the backend in this scenario.
- Queued jobs survive a restart, unit: durability belongs to Redis and the worker together and has no unit-sized rule of its own. Queued jobs, e2e: Playwright cannot stop the backend it started, so the integration test restarts the app against the same Redis.
- The Report shows the changed Notes, unit: the Report reads what the queue stored; the rule that the end job runs after the Note jobs is Task 5's integration test.
- The badge survives a deletion, integration: the badge is state of the page alone.

**Unit run:** `pnpm test`
**Integration run:** `pnpm exec vitest run --project backend --project agent`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-04-voice-note-edit pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-04-voice-note-edit/` — a screenshot at every assertion plus a video and a trace per test (Playwright writes them there while `E2E_EVIDENCE_DIR` is set). The folder is git-ignored.

The live checks of the tutor (Task 12) need a real Provider key and run with `pnpm test:live`, never in `pnpm check`. They are not a Test Strategy level; their measured rates go into `apps/agent/AGENTS.md`.

## Quality Gates

All of them are green at the base commit, so each runs on the whole project. At `6fd2259`, `pnpm check` passed (format, lint, typecheck and 93 test files with 1104 tests, exit 0); `6230a55` adds only the spec and the plan's base is that commit. `vite build` of the frontend also passed at `6230a55`. There is no CI config in the repo; the gates are the root scripts that `CLAUDE.md` names.

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

`pnpm sonar` runs `pnpm test` first, which writes the coverage Sonar reads, then scans. It needs SonarQube up (`pnpm sonar:up`, and `pnpm sonar:setup` if the token is rejected).

## Review Focus

Inputs the spec implies and the tasks' main tests do not name, most likely first. Each has its test in the task that owns the code.

1. **Redis cannot be reached:** the Note route answers `503` within 3 s instead of hanging (Task 5: `answers 503 within 3 seconds when Redis cannot be reached`).
2. **A job that can never succeed must not stall the lane:** a job for a room with no Conversation is dropped and the next job runs; a transient failure is retried in place and later jobs keep their order (Task 5: `drops a job for an unknown room and runs the next job`, `retries a transient failure in place and keeps the order`).
3. **A burst:** save, edit and delete of one Note in quick succession end with the Note deleted, never alive again (Task 5: `a burst of save, edit and delete ends with the Note deleted`; Task 6 repeats it through the routes).
4. **Odd arguments from the model:** English that differs by case, curly quotes or a final period; an edit that changes nothing; a Conversation already at 50 Notes (Task 1 `findNote finds a Note whose English differs only in case, quotes or a final period`; Task 8 `refuses an edit that changes nothing`; Task 3 `edits a Note when the Conversation holds 50 Notes`).
5. **A browser that cannot read the call, or has no Notes yet:** a payload it cannot read leaves the panel as it is and answers `2001`; a change that arrives before the first fetch is applied once the Notes load (Task 10 `answers an RpcError 2001 and passes nothing on for a payload it cannot read`; Task 11 `applies a change that arrived before the first fetch`).

## File Structure

| Path                                                                                                          | Responsibility                                                   |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `packages/shared/src/note-changes.ts` (new)                                                                   | Key and change schemas, `normalizeKey`, `findNote`, `changeNote` |
| `packages/shared/src/notes-rpc.ts`, `ingest-job.ts` (new)                                                     | The `notesChanged` RPC contract; the queue's job schema          |
| `apps/backend/src/conversations/conversations.service.ts`                                                     | `deleteNote`, `editNote` against Postgres                        |
| `apps/backend/src/conversations/ingest-queue.ts`, `ingest.processor.ts` (new)                                 | Add jobs; the one worker                                         |
| `apps/backend/src/conversations/agent-ingest.controller.ts`                                                   | Note and end routes enqueue; `DELETE` and `PATCH`                |
| `apps/backend/src/{app.module.ts,conversations/conversations.module.ts,config/env.schema.ts}`                 | BullMQ wiring; `REDIS_URL`, `INGEST_QUEUE_PREFIX`                |
| `apps/backend/test/{database/global-setup.ts,support/*}`                                                      | Redis Testcontainer; a fresh prefix per app; the drain helper    |
| `apps/agent/src/{delete-note-tool.ts,edit-note-tool.ts,notes-rpc.ts,write-queue.ts}` (new)                    | The tools, the browser call, ordered writes                      |
| `apps/agent/src/{backend-client.ts,conversation-agent.ts,tutor-instructions.ts}`                              | HTTP methods; wiring; instructions                               |
| `apps/frontend/src/conversation/{pending-note-changes.ts,use-pending-note-changes.ts,use-notes-rpc.ts}` (new) | Pending changes and the RPC hook                                 |
| `apps/frontend/src/conversation/{notes-panel.tsx,conversation-session.tsx,use-unseen-notes.ts}`               | Overlay; wiring; badge                                           |
| `docker-compose.yml`, `.env.example`, `apps/backend/.env.example`, `README.md`, `e2e/*`                       | Redis in the stack and in the e2e run                            |

---

### Task 1: The rules that find and change a Note (shared)

**Files:**

- Create: `packages/shared/src/note-changes.ts`
- Modify: `packages/shared/src/index.ts` (export the new names)
- Modify: `apps/backend/src/learner/spacing.ts` (remove `normalizeKey` and `QUOTES`, `LEADING_NOISE`, `TRAILING_NOISE`), `apps/backend/src/learner/learner.service.ts` (import `normalizeKey` from `@open-lang/shared`)
- Test: Create `packages/shared/test/note-changes.spec.ts`; Modify `apps/backend/test/learner-spacing.spec.ts` (the `normalizeKey` cases move out)

**Interfaces:**

- Consumes: `noteSchema`, `noteKindSchema`, `NOTE_LIMITS`, `Note`, `NoteKind` from `./note.ts`.
- Produces:

```ts
export const noteKeySchema: z.ZodType<NoteKey>; // { kind, english (1..120) }
export type NoteKey = { kind: NoteKind; english: string };
export const noteChangesSchema: z.ZodType<NoteChanges>; // { kind?, english?, meaning?, said? }, at least one, same limits as a Note
export type NoteChanges = {
  kind?: NoteKind;
  english?: string;
  meaning?: string;
  said?: string;
};
export function normalizeKey(english: string): string; // moved, unchanged
export type NoteLookup<N> =
  { status: 'found'; note: N } | { status: 'not-found' | 'ambiguous' };
export function findNote<N extends Note>(
  notes: readonly N[],
  key: NoteKey,
): NoteLookup<N>;
export type NoteChangeResult<N> =
  | { status: 'changed'; note: N }
  | { status: 'not-found' | 'ambiguous' | 'collision' | 'invalid' };
export function changeNote<N extends Note>(
  notes: readonly N[],
  key: NoteKey,
  changes: NoteChanges,
): NoteChangeResult<N>;
```

- [ ] **Step 1: Write the failing tests** in `note-changes.spec.ts`. Move the `normalizeKey` cases from `learner-spacing.spec.ts` unchanged. Add, with the spec's values:
  - `findNote finds an exact match before a normalized twin` (notes `Homepage` and `homepage`, key `homepage` → the second).
  - `findNote finds a Note whose English differs only in case, quotes or a final period` (stored `don't worry`, key `Don’t worry.`).
  - `findNote answers ambiguous when two Notes match only after normalizing` (stored `Homepage`, `HOMEPAGE`; key `homepage`).
  - `findNote answers not-found for the same English in another kind`.
  - `changeNote changes the meaning and keeps id, createdAt and the other fields` (a `StoredNote`; `result.note` equals the original with the new `meaning`).
  - `changeNote lets a Note change the case of its own English` (`Homepage` → `homepage` is `changed`).
  - `changeNote moves a word to a phrase`; `refuses a move to correction without said` (`invalid`); `moves a Note to correction with said`; `clears said when a correction moves to another kind`; `ignores said for a Note that is not a correction`.
  - `changeNote refuses an English another Note of the target kind already has` (`collision`, also after normalizing).
  - `changeNote refuses text over the limit` (121 characters → `invalid`); `passes not-found and ambiguous through`.
  - `noteChangesSchema` rejects `{}`, rejects `{ english: '' }`, accepts `{ meaning: 'x' }`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project shared note-changes` — Expected: FAIL, `../src/note-changes.ts` not found.
- [ ] **Step 3: Implement** the interfaces above in `note-changes.ts`. `findNote`: keep the Notes of `key.kind`; an exact `english` match wins; else the Notes whose `normalizeKey` equals the key's, one is `found`, none is `not-found`, several are `ambiguous`. `changeNote`: find, build the next `kind`, `english`, `meaning` and `said` by the Global Constraints, check the result with `noteSchema.safeParse`, check `collision` against every other Note, and return `{ ...found, ...next }`. Move `normalizeKey` and its three constants verbatim. Export everything from `index.ts`; update the two backend imports and delete the moved cases from `learner-spacing.spec.ts`.
- [ ] **Step 4: Run to verify it passes.** Run: `pnpm exec vitest run --project shared --project backend note-changes learner-spacing learner-update` — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add packages/shared apps/backend/src/learner apps/backend/test/learner-spacing.spec.ts
git commit -m "feat(shared): the rules that find and change a Note"
```

### Task 2: The contracts of the RPC, the routes and the queue (shared)

**Files:**

- Modify: `packages/shared/src/note-changes.ts` (add `noteEditRequestSchema`), `packages/shared/src/index.ts`
- Create: `packages/shared/src/notes-rpc.ts`, `packages/shared/src/ingest-job.ts`
- Test: Create `packages/shared/test/notes-rpc.spec.ts`, `packages/shared/test/ingest-job.spec.ts`; extend `note-changes.spec.ts`

**Interfaces:**

- Consumes: `noteKeySchema`, `noteChangesSchema`, `noteSchema` (Task 1 and `note.ts`).
- Produces:

```ts
export const noteEditRequestSchema: z.ZodType<NoteEditRequest>; // { key: NoteKey, changes: NoteChanges }
export type NoteEditRequest = { key: NoteKey; changes: NoteChanges };
export const NOTES_RPC_METHOD = 'notesChanged';
export const notesChangedSchema: z.ZodType<NotesChanged>; // { type: 'edit', key, changes } | { type: 'delete', key }
export type NotesChanged =
  ({ type: 'edit' } & NoteEditRequest) | { type: 'delete'; key: NoteKey };
export const ingestJobSchema: z.ZodType<IngestJob>;
export type IngestJob =
  | { type: 'saveNote'; roomName: string; note: Note }
  | { type: 'editNote'; roomName: string; key: NoteKey; changes: NoteChanges }
  | { type: 'deleteNote'; roomName: string; key: NoteKey }
  | { type: 'end'; roomName: string };
```

- [ ] **Step 1: Write the failing tests:** `noteEditRequestSchema accepts a key with changes and refuses empty changes`; `NOTES_RPC_METHOD is notesChanged`; `notesChangedSchema accepts an edit and a delete and refuses an unknown type, a missing key and empty changes`; `ingestJobSchema accepts each of the four jobs and refuses an empty room name or an unknown type`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project shared notes-rpc ingest-job note-changes` — Expected: FAIL.
- [ ] **Step 3: Implement** the schemas as discriminated unions on `type`; export them and their types from `index.ts`.
- [ ] **Step 4: Run to verify it passes.** Same command — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add packages/shared
git commit -m "feat(shared): contracts of the notesChanged call and the ingest jobs"
```

### Task 3: Delete and edit a Note in the service (backend)

**Files:**

- Modify: `apps/backend/src/conversations/conversations.service.ts`
- Test: Create `apps/backend/test/note-changes.spec.ts` (real Postgres through `startTestApp`, as `agent-ingest.spec.ts` does)

**Interfaces:**

- Consumes: `findNote`, `changeNote`, `NoteKey`, `NoteChanges` (Task 1); the existing private `conversationOf(roomName)` (throws `NotFoundException` for an unknown room).
- Produces:

```ts
export type NoteChangeOutcome = 'done' | 'not-found' | 'ambiguous' | 'collision' | 'invalid';
// ConversationsService
deleteNote(roomName: string, key: NoteKey): Promise<NoteChangeOutcome>; // done | not-found | ambiguous
editNote(roomName: string, key: NoteKey, changes: NoteChanges): Promise<NoteChangeOutcome>;
```

- [ ] **Step 1: Write the failing tests.** Seed Notes with `ConversationsService.recordNote`; read back with `listNotes` from `test/support/conversations.ts`.
  - `deleteNote removes the Note and leaves the others`; `deleteNote finds a Note by its normalized English`; `deleteNote of an unknown Note changes nothing` (`not-found`); `deleteNote answers ambiguous and removes nothing`.
  - `editNote changes the meaning in place` (same id, `createdAt` and position in `listNotes`); `editNote changes the English`; `editNote moves a Note to another kind`; `editNote refuses a move to correction without said` (`invalid`, Note unchanged); `editNote refuses a collision and changes nothing`.
  - `edits a Note when the Conversation holds 50 Notes` (`MAX_NOTES_PER_CONVERSATION`; the count stays 50).
  - `leaves the Notes of another room alone`; `throws NotFoundException for a room with no Conversation`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project backend note-changes` — Expected: FAIL, the methods do not exist.
- [ ] **Step 3: Implement** both methods: load the Conversation's Notes (id, kind, english, meaning, said), decide with `findNote` / `changeNote`, then `prisma.note.delete` / `prisma.note.update` by id, writing only what changed. A unique-key violation from Postgres (Prisma `P2002`) is `collision`. Log only the room and the outcome.
- [ ] **Step 4: Run to verify it passes.** Same command — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/conversations/conversations.service.ts apps/backend/test/note-changes.spec.ts
git commit -m "feat(backend): delete and edit a Note of a Conversation"
```

### Task 4: Redis in the stack (configuration and docs)

**Files:**

- Modify: `docker-compose.yml`, `.env.example`, `apps/backend/.env.example`, `README.md`, `apps/backend/src/config/env.schema.ts`, `e2e/playwright.config.ts`, `apps/backend/test/support/test-app.ts`
- Test: Modify `apps/backend/test/env-schema.spec.ts`

**Interfaces:**

- Produces: env `REDIS_URL` (required, `redis://` or `rediss://`), `INGEST_QUEUE_PREFIX` (optional; blank counts as unset; the default `open-lang` is applied where the queue is registered, Task 5); a Compose service `redis`.

- [ ] **Step 1: Write the failing tests** in `env-schema.spec.ts`: `accepts a redis URL and a rediss URL`; `rejects a REDIS_URL that is not a Redis URL` (`http://localhost`); `reads a blank INGEST_QUEUE_PREFIX as unset`. Add `REDIS_URL: 'redis://localhost:6379'` to `testEnv` in `test-app.ts`; the existing `it.each(Object.keys(testEnv))` cases in `env-schema.spec.ts` and `startup.spec.ts` then also require it.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project backend env-schema startup` — Expected: FAIL for the new cases.
- [ ] **Step 3: Implement.** `env.schema.ts`: `REDIS_URL: z.url({ protocol: /^rediss?$/ })`, `INGEST_QUEUE_PREFIX: unsetIfEmpty(z.string())`. `docker-compose.yml`: service `redis` (`redis:8-alpine`, `command: redis-server --appendonly yes`, a volume `redis-data`, port `127.0.0.1:${REDIS_PORT:-6379}:6379`, a `redis-cli ping` healthcheck in the style of the Postgres one). Root `.env.example`: `REDIS_PORT=6379` with a comment like `POSTGRES_PORT`'s. `apps/backend/.env.example`: `REDIS_URL=redis://localhost:6379` and a commented `INGEST_QUEUE_PREFIX`. `README.md`: Redis among the Compose services, the port note, the env vars. `e2e/playwright.config.ts`: `REDIS_URL` built from `REDIS_PORT` (as `postgresPort`) and a run-unique `INGEST_QUEUE_PREFIX` (as `E2E_AGENT_NAME`) in the backend's `env`.
- [ ] **Step 4: Run to verify it passes.** Run: `pnpm exec vitest run --project backend env-schema startup` — Expected: PASS. Run: `docker compose up --detach --wait redis` — Expected: `redis` listed as `Healthy`. Run: `docker compose exec redis redis-cli ping` — Expected: `PONG`.
- [ ] **Step 5: Commit**

```bash
git add docker-compose.yml .env.example apps/backend e2e/playwright.config.ts README.md
git commit -m "feat: Redis in the Compose stack, REDIS_URL for the backend"
```

### Task 5: The ingest queue and its worker (backend)

**Files:**

- Modify: `apps/backend/package.json` (add `bullmq`, `@nestjs/bullmq`; dev `@testcontainers/redis`, version like `@testcontainers/postgresql`), `pnpm-lock.yaml`, `apps/backend/src/app.module.ts`, `apps/backend/src/conversations/conversations.module.ts`, `apps/backend/src/conversations/agent-ingest.controller.ts` (`notes` and `end` enqueue and answer `202`)
- Create: `apps/backend/src/conversations/ingest-queue.ts`, `apps/backend/src/conversations/ingest.processor.ts`, `apps/backend/test/support/ingest-queue.ts`
- Modify (tests): `apps/backend/test/database/global-setup.ts`, `apps/backend/test/support/test-app.ts`, `apps/backend/test/support/conversations.ts`, `apps/backend/test/agent-ingest.spec.ts`, `e2e/tests/agent-ingest.ts`
- Test: Create `apps/backend/test/ingest-queue.spec.ts`

**Interfaces:**

- Consumes: `IngestJob`, `ingestJobSchema` (Task 2); `ConversationsService.recordNote`, `recordEnd`, `deleteNote`, `editNote`.
- Produces:

```ts
export const INGEST_QUEUE_NAME = 'ingest';
export const INGEST_TRIES = 3;
export const INGEST_RETRY_DELAY_MS = 250;
export const INGEST_ENQUEUE_TIMEOUT_MS = 2000;
@Injectable()
export class IngestQueue {
  add(job: IngestJob): Promise<void>;
} // rejects with ServiceUnavailableException when Redis cannot be reached within INGEST_ENQUEUE_TIMEOUT_MS
@Processor(INGEST_QUEUE_NAME, { concurrency: 1 })
export class IngestProcessor extends WorkerHost {
  process(job: Job<IngestJob>): Promise<void>;
}
// test/support/ingest-queue.ts
export function drainIngestQueue(app: INestApplication<App>): Promise<void>; // resolves when no job is waiting, active or delayed
```

- [ ] **Step 1: Install and read the docs.** Run: `pnpm --filter @open-lang/backend add bullmq @nestjs/bullmq` and `pnpm --filter @open-lang/backend add -D @testcontainers/redis`. Read the docs of the installed versions (Context7 `/nestjs/bull`, `/taskforcesh/bullmq`) for `BullModule.forRootAsync`, `registerQueue`, the `prefix` option, closing on shutdown, the Redis settings BullMQ requires, and a bounded wait when Redis is down. Check `@nestjs/bullmq` against NestJS 12.5.
- [ ] **Step 2: Test infrastructure.** In `global-setup.ts` start a `RedisContainer('redis:8-alpine')` beside Postgres, `project.provide('redisUrl', …)` (declare it in `ProvidedContext`), stop it in the teardown. In `test-app.ts`, `testEnv.REDIS_URL` becomes `inject('redisUrl')`, and `startTestApp` sets a fresh `INGEST_QUEUE_PREFIX` for every app unless the caller passes one. `drainIngestQueue` polls the queue's job counts (get the queue with `getQueueToken(INGEST_QUEUE_NAME)`). `ingestNote` and `endConversation` in `support/conversations.ts` expect `202`, then await `drainIngestQueue`.
- [ ] **Step 3: Write the failing tests** in `ingest-queue.spec.ts` (real Postgres and Redis through `startTestApp`; jobs added through `IngestQueue`):
  - `runs a saveNote job through the worker and stores the Note`.
  - `runs jobs in the order they were added` (`saveNote`, `editNote`, `deleteNote` of one Note ends with no Note); `a burst of save, edit and delete ends with the Note deleted` (twenty rounds in a loop, each ending deleted).
  - `runs the end job after the Note jobs` (the Conversation has `endedAt` and every Note stored when it runs; spy on `recordEnd`'s call order).
  - `runs the same job twice without changing the result`.
  - `drops a job for an unknown room and runs the next job`.
  - `retries a transient failure in place and keeps the order` (`vi.spyOn(ConversationsService.prototype, 'recordNote')` rejects once; a later `deleteNote` job still runs after it).
  - `keeps a job that fails every try as failed and runs the next job`.
  - `logs a refused job and runs the next` (an `editNote` collision is logged and the lane goes on).
  - `logs the room and the job type, never the text of a Note` (capture the Nest logger output).
  - `runs jobs added while no worker was running` (add jobs to a fixed `INGEST_QUEUE_PREFIX` with a bare BullMQ `Queue`, then `startTestApp` with that prefix and drain; the Notes are stored in order).
  - `answers 503 within 3 seconds when Redis cannot be reached` (`startTestApp({ REDIS_URL: 'redis://127.0.0.1:1' })`, a `POST …/notes`).
  - In `agent-ingest.spec.ts`: `notes` and `end` answer `202`, `turns` `204`, an unknown room answers `202` and stores nothing.
- [ ] **Step 4: Run to verify it fails.** Run: `pnpm exec vitest run --project backend ingest-queue agent-ingest` — Expected: FAIL (no queue, `204` instead of `202`).
- [ ] **Step 5: Implement.** `BullModule.forRootAsync` in `AppModule` reads `REDIS_URL` and `INGEST_QUEUE_PREFIX` (default `open-lang`) through `ConfigService`; `registerQueue({ name: INGEST_QUEUE_NAME, defaultJobOptions: { attempts: 1, removeOnComplete: true, removeOnFail: 100 } })` in `ConversationsModule`, with `IngestQueue` and `IngestProcessor` as providers. `IngestProcessor.process` parses the job with `ingestJobSchema`, calls the matching service method, and treats `NotFoundException` and an outcome other than `done` as final (log room, job type, outcome); any other error is retried in place up to `INGEST_TRIES` times, `INGEST_RETRY_DELAY_MS` apart, then rethrown. The controller's `recordNote` and `recordEnd` build the job from `:roomName` and the body, `await queue.add(...)`, and answer `202`. Update `e2e/tests/agent-ingest.ts` so `postNote` and `postEnd` expect `202` and `postTurn` `204`.
- [ ] **Step 6: Run the whole backend suite.** Run: `pnpm exec vitest run --project backend` — Expected: every test that posts a Note or an end marker and then reads is red until it awaits `drainIngestQueue` or expects `202`; fix each one that way (the failures are the worklist). Then Expected: PASS.
- [ ] **Step 7: Commit**

```bash
git add apps/backend pnpm-lock.yaml e2e/tests/agent-ingest.ts
git commit -m "feat(backend): Notes and the end marker go through a BullMQ queue on Redis"
```

### Task 6: The routes to delete and change a Note (backend)

**Files:**

- Modify: `apps/backend/src/conversations/agent-ingest.controller.ts`
- Test: Create `apps/backend/test/note-change-routes.spec.ts`

**Interfaces:**

- Consumes: `noteKeySchema`, `noteEditRequestSchema` (Task 2); `IngestQueue.add` (Task 5); `drainIngestQueue`.
- Produces: `DELETE /api/agent/conversations/:roomName/notes` and `PATCH` on the same path, `202`, Agent key only.

- [ ] **Step 1: Write the failing tests:**
  - `DELETE on the notes route answers 202 and the Note is gone once the queue is drained`.
  - `PATCH on the notes route answers 202 and the Note changes in place`.
  - `answers 400 for a body that breaks the contract` (`it.each`: a `DELETE` without `english`, a `PATCH` with empty `changes`, a `PATCH` with a 121-character meaning, an unknown `kind`).
  - `answers as the Notes route does without the Agent key` (copy the status the existing Notes route test expects).
  - `a refused change answers 202 and leaves the Notes as they were` (a collision).
  - `a PATCH then a DELETE in one burst ends with the Note deleted` (through the routes, ten rounds).
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project backend note-change-routes` — Expected: FAIL, `404` for the routes.
- [ ] **Step 3: Implement** `@Delete(':roomName/notes')` and `@Patch(':roomName/notes')` with `@HttpCode(HttpStatus.ACCEPTED)`, bodies checked by `@Body({ schema })` like the existing handlers, each building an `editNote` or `deleteNote` job for `IngestQueue.add`.
- [ ] **Step 4: Run to verify it passes.** Same command — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/conversations/agent-ingest.controller.ts apps/backend/test/note-change-routes.spec.ts
git commit -m "feat(backend): routes to delete and change a Note"
```

### Task 7: Ordered note writes in the Agent

**Files:**

- Modify: `apps/agent/src/backend-client.ts`, `apps/agent/src/conversation-agent.ts`
- Create: `apps/agent/src/write-queue.ts`
- Test: Modify `apps/agent/test/backend-client.spec.ts`; Create `apps/agent/test/write-queue.spec.ts`

**Interfaces:**

- Consumes: `NoteKey`, `NoteChanges` (Task 1); the fake backend in `test/fake-backend.ts` (it records `method`, `url`, `body`, and `events`).
- Produces:

```ts
// BackendClient gains
deleteNote(roomName: string, key: NoteKey): Promise<void>;             // DELETE …/notes, body { kind, english }
editNote(roomName: string, key: NoteKey, changes: NoteChanges): Promise<void>; // PATCH …/notes, body { key, changes }
// write-queue.ts
export function serializeNoteWrites(backend: BackendClient): BackendClient; // sendNote, deleteNote, editNote run one at a time, in call order; sendTurn and sendEnd pass straight through
```

- [ ] **Step 1: Write the failing tests.** `backend-client.spec.ts`: `sends a delete as DELETE to the notes route with the bearer key and the key as JSON`; `sends an edit as PATCH with { key, changes }`; `retries a delete as it retries other sends`; `logs the room, the route and the attempt, never the English of the Note`. `write-queue.spec.ts` (fake backend with `responseDelayMs`): `serializeNoteWrites keeps the order of the calls` (three calls; in `events` each `received` comes after the previous `answered`); `lets a turn through while a note write is slow`; `trackPendingSends(serializeNoteWrites(client)).settled() waits for the queued writes`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project agent backend-client write-queue` — Expected: FAIL.
- [ ] **Step 3: Implement.** Generalize `post` to take the HTTP method; add the two methods; `trackPendingSends` wraps them too. `serializeNoteWrites` chains each note write on the previous one's promise (the client never rejects, so the chain never breaks). In `conversation-agent.ts` build `trackPendingSends(serializeNoteWrites(backend))`.
- [ ] **Step 4: Run to verify it passes.** Run: `pnpm exec vitest run --project agent backend-client write-queue conversation-agent` — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add apps/agent/src apps/agent/test
git commit -m "feat(agent): note writes reach the backend in order"
```

### Task 8: The deleteNote and editNote tools, the browser call and the instructions (Agent)

**Files:**

- Create: `apps/agent/src/delete-note-tool.ts`, `apps/agent/src/edit-note-tool.ts`, `apps/agent/src/notes-rpc.ts`
- Modify: `apps/agent/src/conversation-agent.ts`, `apps/agent/src/tutor-instructions.ts`, `apps/agent/AGENTS.md` (file layout and a "Changing Notes by voice" section; no measured numbers yet)
- Test: Create `apps/agent/test/delete-note-tool.spec.ts`, `apps/agent/test/edit-note-tool.spec.ts`; Modify `apps/agent/test/tutor-instructions.spec.ts`, `apps/agent/test/conversation-agent.spec.ts`

**Interfaces:**

- Consumes: `BackendClient.deleteNote`, `editNote` (Task 7); `PanelRoom` from `panel-tool.ts`; `NotesChanged`, `NOTES_RPC_METHOD`, `noteKeySchema`, `noteChangesSchema` (Tasks 1 and 2).
- Produces:

```ts
// notes-rpc.ts: calls the User's browser like setPanel does (first remote participant of kind STANDARD, responseTimeout 5000); never rejects; logs a warning with the change type and the error, never the Note's text
export function notifyNotesChanged(
  room: PanelRoom,
  change: NotesChanged,
): Promise<void>;
// both return the tool that llm.tool makes, as createSaveNoteTool does
export function createDeleteNoteTool(deps: {
  backend: BackendClient;
  room: PanelRoom;
  roomName: string;
});
export function createEditNoteTool(deps: {
  backend: BackendClient;
  room: PanelRoom;
  roomName: string;
});
```

`deleteNote` parameters: `{ kind, english }` (English at most 120). `editNote` parameters, all required and nullable except the key (OpenAI strict mode): `{ kind, english, newKind, newEnglish, newMeaning, newSaid }`, a `null` meaning "leave it".

- [ ] **Step 1: Write the failing tests** (the `note-tool.spec.ts` and `panel-tool.spec.ts` style: a `FakeLLM` scripts the call, a fake backend and a recording room):
  - `the deleteNote tool sends the HTTP call and the RPC` (a `DELETE` with `{ kind: 'word', english: 'homepage' }` reaches the fake backend; the recording room gets `{ type: 'delete', key }` on `notesChanged`).
  - `the editNote tool sends a PATCH and the RPC with only the fields to change` (`newMeaning` set, the rest `null` → `changes: { meaning }`).
  - `refuses an edit that changes nothing` (all `new*` null → the call's output is an error, nothing is sent).
  - `refuses a change that breaks the contract` (English over 120).
  - `still sends the HTTP call when the browser does not answer` (the RPC rejects; the tool does not throw).
  - `still sends the HTTP call when the User is not in the room`.
  - `returns without waiting for the browser or the backend` (a hanging RPC and a slow fake backend; the call's output arrives first).
  - `tutor-instructions.spec.ts`: the instructions say to call `deleteNote` when the User says they already know a Note or asks to remove one, `editNote` when asked to change one, to say in one sentence what changed, and never to do either on its own; both note orders carry the order line.
  - `conversation-agent.spec.ts`: `gives the tutor deleteNote and editNote only when the room has a name`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project agent delete-note-tool edit-note-tool tutor-instructions conversation-agent` — Expected: FAIL.
- [ ] **Step 3: Implement** the three modules. Each tool's `execute` validates with `noteKeySchema` / `noteChangesSchema` (a failure throws `llm.ToolError('The note was not changed: …')`), then starts `notifyNotesChanged(room, change)` and the backend call without awaiting either, and returns nothing. Add the instruction lines in `tutor-instructions.ts` in the style of the existing ones, with the order line chosen by the `NoteOrder` like `NOTE_ORDER_LINE`. Wire both tools into `conversation-agent.ts` beside `saveNote`, using `ctx.room`.
- [ ] **Step 4: Run to verify it passes.** Same command — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add apps/agent
git commit -m "feat(agent): the tutor deletes and changes Notes by voice"
```

### Task 9: The new-Note badge follows the count down (frontend)

**Files:**

- Modify: `apps/frontend/src/conversation/use-unseen-notes.ts`
- Test: Modify `apps/frontend/test/use-unseen-notes.spec.tsx`

**Interfaces:**

- Consumes / Produces: `useUnseenNotes(noteCount: number, isNotesShown: boolean): boolean`, unchanged signature.

- [ ] **Step 1: Write the failing tests** with the file's `renderUnseenNotes` helper: `follows the count down: a note that arrives after a deletion still counts` (shown with 3 → hidden → `becomes(2, false)` → `becomes(3, false)` → `hasUnseen()` is `true`); `stays false while the count only goes down`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project frontend use-unseen-notes` — Expected: FAIL on the first new test.
- [ ] **Step 3: Implement:** when `noteCount` is below `seenCount`, `seenCount` becomes `noteCount` (adjusted while rendering, as the hook already does).
- [ ] **Step 4: Run to verify it passes.** Same command — Expected: PASS, with the file's existing tests.
- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/conversation/use-unseen-notes.ts apps/frontend/test/use-unseen-notes.spec.tsx
git commit -m "fix(frontend): the new-Note badge follows the Note count down"
```

### Task 10: Pending Note changes and the RPC hook (frontend)

**Files:**

- Create: `apps/frontend/src/conversation/pending-note-changes.ts`, `apps/frontend/src/conversation/use-notes-rpc.ts`
- Test: Create `apps/frontend/test/pending-note-changes.spec.ts`, `apps/frontend/test/use-notes-rpc.spec.tsx` (the Room double of `test/unconnected-room.ts`: `rpcMethods()`, `agentCalls(method, payload)`)

**Interfaces:**

- Consumes: `findNote`, `changeNote`, `NotesChanged`, `notesChangedSchema`, `NOTES_RPC_METHOD`, `StoredNote` from `@open-lang/shared`.
- Produces:

```ts
export const PENDING_NOTE_CHANGE_TTL_MILLISECONDS = 10_000;
export interface PendingNoteChange {
  readonly change: NotesChanged;
  readonly receivedAt: number;
}
/** `notes` with each pending change applied in order; a change that finds no Note, is ambiguous, collides or is invalid is skipped. */
export function applyPendingChanges(
  notes: readonly StoredNote[],
  pending: readonly PendingNoteChange[],
): StoredNote[];
/** The changes still worth showing: younger than the TTL and not yet reflected by `serverNotes`. */
export function stillPending(
  serverNotes: readonly StoredNote[],
  pending: readonly PendingNoteChange[],
  now: number,
): PendingNoteChange[];
export const BAD_NOTES_REQUEST = 2001;
export function useNotesRpc(
  room: Room,
  onChange: (change: NotesChanged) => void,
): void;
```

A change is reflected when a delete finds no Note, an edit finds no Note under its key (it was renamed or deleted), or an edit finds a Note that already equals the changed one.

- [ ] **Step 1: Write the failing tests.** `pending-note-changes.spec.ts`: `applyPendingChanges removes a deleted Note`; `applyPendingChanges edits a Note in place` (same id, `createdAt` and position); `applyPendingChanges moves a Note to another group`; `applies changes in the order received` (edit then delete); `skips a change that finds no Note, is ambiguous or collides`; `stillPending drops a change once the server Notes reflect it` (delete, rename and meaning-only edit); `stillPending keeps a change the server Notes do not reflect yet`; `stillPending drops a change after 10 seconds` (kept at 9 999 ms, dropped at 10 000 ms). `use-notes-rpc.spec.tsx`: `registers notesChanged while mounted and removes it when unmounted`; `answers ok and passes the change on`; `answers an RpcError 2001 and passes nothing on for a payload it cannot read` (not JSON; JSON of the wrong shape).
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project frontend pending-note-changes use-notes-rpc` — Expected: FAIL.
- [ ] **Step 3: Implement.** `useNotesRpc` mirrors `usePanelRpc` (register on mount, unregister on unmount, `safeParse` with `notesChangedSchema`, `Promise.reject(new RpcError(BAD_NOTES_REQUEST, …))` for a payload it cannot read). The two pure functions use `changeNote` and `findNote` from shared.
- [ ] **Step 4: Run to verify it passes.** Same command — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/conversation apps/frontend/test
git commit -m "feat(frontend): pending Note changes and the notesChanged RPC hook"
```

### Task 11: The Notes panel shows the changes at once (frontend)

**Files:**

- Create: `apps/frontend/src/conversation/use-pending-note-changes.ts`
- Modify: `apps/frontend/src/conversation/notes-panel.tsx` (`NotesPanel({ roomName, pending? })`, `useNoteCount(roomName, pending?)`), `apps/frontend/src/conversation/conversation-session.tsx`
- Test: Modify `apps/frontend/test/notes-panel.spec.tsx`, `apps/frontend/test/conversation-page.spec.tsx` (the `rpcMethods()` expectations now include `notesChanged`)

**Interfaces:**

- Consumes: `applyPendingChanges`, `stillPending`, `PendingNoteChange`, `PENDING_NOTE_CHANGE_TTL_MILLISECONDS`, `useNotesRpc` (Task 10).
- Produces:

```ts
export function usePendingNoteChanges(): {
  readonly pending: readonly PendingNoteChange[];
  readonly add: (change: NotesChanged) => void;
};
```

The panel shows `applyPendingChanges(serverNotes, stillPending(serverNotes, pending, now))`. "Mới" is still decided on the server's Notes. A timer re-renders the panel when the oldest pending change expires, so a refused change goes without a poll.

- [ ] **Step 1: Write the failing tests** with the file's fake-timer `nextPoll` helper: `hides a deleted Note at once and keeps it hidden across a poll that still returns it`; `shows the Note again after 10 seconds when the backend never reflects the deletion`; `shows a refused change until it expires` (an edit the backend never applies stays shown for 10 s, then the Note is as the server has it); `stops tracking a change once the backend reflects it`; `edits a Note in place, without Mới and in the same place`; `moves a Note to another group and updates the group counts`; `applies a change that arrived before the first fetch`; `useNoteCount counts the Notes the panel shows, pending changes included`. In `conversation-page.spec.tsx`: `a notesChanged call from the Agent changes the Notes the page shows` (`agentCalls('notesChanged', payload)` resolves `ok`), and the existing `rpcMethods()` assertions list both methods.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm exec vitest run --project frontend notes-panel conversation-page` — Expected: FAIL.
- [ ] **Step 3: Implement** `usePendingNoteChanges` (state plus the expiry timer), the two new optional parameters, and in `conversation-session.tsx` `const { pending, add } = usePendingNoteChanges(); useNotesRpc(room, add);` passing `pending` to `NotesPanel` and `useNoteCount`.
- [ ] **Step 4: Run to verify it passes.** Run: `pnpm exec vitest run --project frontend` — Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add apps/frontend
git commit -m "feat(frontend): the Notes panel shows a change at once"
```

### Task 12: Live checks of the tutor, and the docs (Agent)

**Files:**

- Modify: `apps/agent/test/live/live-tutor.ts` (give the tutor both tools; the recording room also records `notesChanged` payloads; `LiveTutor` gains `noteRequests(): { method: string; body: unknown }[]` for the `DELETE` and `PATCH` calls the fake backend received, and `notesChangedRequests(): NotesChanged[]`), `apps/agent/test/live/tutor-checks.ts`, the live spec that runs `panelChecks` (Gemini Live only), `apps/agent/AGENTS.md`

**Interfaces:**

- Consumes: Tasks 7 and 8; `runCheck` and `attempts` of `tutor-checks.ts`.
- Produces: `export const noteChangeChecks: readonly TutorCheck[]`, names starting `note-change:` so `-t "note-change:"` runs them alone.

- [ ] **Step 1: Write the checks** in the style of `panelChecks`, each judging the tutor's calls and that it spoke, not its words:
  - `note-change: the tutor deletes a Note the User says they already know` — three attempts. The tutor teaches `homepage` and saves it (`say(ASK_TO_LEARN)` then a request to teach it and note it); then the User says `Từ homepage mình biết rồi, xóa khỏi ghi chú đi.` Expect one `DELETE` with `kind: 'word'` and English matching `homepage`, a `notesChanged` delete for the same key, and that the tutor spoke after.
  - `note-change: the tutor changes the meaning when the User asks` — three attempts; expect a `PATCH` whose `changes` holds a `meaning`.
  - `note-change: the tutor leaves the Notes alone when the User asks it to repeat` — one attempt; no `DELETE`, no `PATCH`.
- [ ] **Step 2: Run the unit side.** Run: `pnpm exec vitest run --project agent run-check` — Expected: PASS (the live checks themselves are excluded from `pnpm test`).
- [ ] **Step 3: Run the live checks.** With a Google key in `apps/agent/.env`, run: `pnpm --filter @open-lang/agent test:live -t "note-change:"` — Expected: PASS. Repeat each of the two choosing checks twelve times, as `AGENTS.md` records for `setPanel`, and write the counts in `docs/superpowers/evidence/2026-12-04-voice-note-edit/live-checks.md`. Without a key, do not run them: say so in the report and write no numbers.
- [ ] **Step 4: Document.** Add the measured rates to the "Changing Notes by voice" section of `apps/agent/AGENTS.md` (or, with no run, the line "not measured yet"), and the live checks to its "Testing" paragraph.
- [ ] **Step 5: Commit**

```bash
git add apps/agent/test/live apps/agent/AGENTS.md
git commit -m "test(agent): live checks that the tutor deletes and changes Notes"
```

### Task 13: End-to-end scenarios

No production code. One test per Test Strategy scenario, written from the spec's wording, with the stack of `pnpm test:e2e` (Compose Postgres, LiveKit and Redis; the backend and the Agent started by `playwright.config.ts`).

**Files:**

- Modify: `e2e/tests/stand-in-tutor.ts` (`StandInTutor.notesChanged(change: NotesChanged): Promise<string>`, the same `performRpc` as `setPanel` with `NOTES_RPC_METHOD`), `e2e/tests/agent-ingest.ts` (`deleteNote(roomName, key)` and `editNote(roomName, key, changes)`, each expecting `202`)
- Test: Create `e2e/tests/voice-note-edit.spec.ts`

- [ ] **Step 1: Write the tests** (a Note posted with `postNote`, the page open with the panel as the existing `voice-panel.spec.ts` does, `saveScreen` at every assertion):
  - `the tutor deletes a Note: it goes at once` — two Notes shown; `tutor.notesChanged({ type: 'delete', key })` answers `ok`; the Note is hidden within 1 s; then `deleteNote(...)`; it is still hidden after 5 s (two polls) and the count on the Ghi chú button dropped.
  - `a deletion stays hidden while the backend is slow` — send only the RPC; the Note stays hidden for 3 s (one poll sees it still on the server); then send the HTTP call; it stays hidden.
  - `the tutor edits a Note in place` — an edit of the meaning; the new text shows, the Note keeps its place in its group and has no Mới.
  - `the tutor moves a Note to another group` — Từ / cụm (2) and Câu hay (1) become (1) and (2).
  - `a refused change goes after 10 seconds` — an RPC edit to an English another Note of the group has; the page shows it; the HTTP edit is refused by the worker; within 12 s the page shows the original again.
  - `a missing Note: nothing else changes` — an RPC and an HTTP delete for a key no Note has; the other Notes stay.
  - `an edit then a delete ends deleted` — `editNote` then `deleteNote` back to back; the Note is gone and stays gone through two polls.
  - `the Report shows the changed Notes` — three Notes, one deleted, one edited, `postEnd` as `tutor-notes.spec.ts` ends a Conversation; the tab Đã học shows the changed Notes and `2 ghi chú`.
  - `the badge still turns on after a deletion` — open Ghi chú and close it, delete a Note, post a new one; the badge on the button turns blue.
- [ ] **Step 2: Run to verify they pass.** Run: `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-04-voice-note-edit pnpm test:e2e voice-note-edit` — Expected: PASS.
- [ ] **Step 3: Prove they can fail.** Make `applyPendingChanges` return its notes unchanged; run the same command — Expected: FAIL in the first four tests. Restore it.
- [ ] **Step 4: Commit**

```bash
git add e2e
git commit -m "test(e2e): the tutor deletes and changes Notes by voice, end to end"
```

---

## Self-review

- **Spec coverage:** the RPC with the change and the pending overlay (Tasks 10, 11); the Agent's ordered writes and the tools (7, 8); the queue, the worker, in-place retries, idempotence and `202` (5, 6); shared rules and `normalizeKey` (1, 2); the badge fix (9); Redis in Compose, env, `.env.example`, e2e config and README (4); tests on Redis with Testcontainers and the drain helper (5); the live checks (12); every scenario of the spec's "how it will be verified" (Test Strategy, 13). Left out on purpose: marking an item as learned, the `ROLE` switch, buttons.
- **Type consistency:** `NoteKey`, `NoteChanges`, `NotesChanged`, `IngestJob`, `NoteChangeOutcome`, `serializeNoteWrites`, `notifyNotesChanged`, `PendingNoteChange`, `applyPendingChanges`, `stillPending` and `usePendingNoteChanges` carry the same names and shapes where they are produced and where they are used.
- **Open for the executor to read in the docs of the installed versions:** the BullMQ and `@nestjs/bullmq` calls named in Task 5 Step 1, including that `@nestjs/bullmq` works with NestJS 12.5, and how BullMQ behaves when Redis is down. The plan fixes the behavior (`503` within 3 s), not the call.
