# Review and habit (batch 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: executing-plans or subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. Do not start before the human approves the spec.

**Goal:** Bring back weak items and give a reason to return.

**Architecture:** `POST /api/token?mode=` picks lesson, review or assessment; the backend builds the brief for that mode; streak and reminder file are frontend only.

**Tech Stack:** TypeScript, NestJS + Prisma, React + Astryx only, LiveKit Agents (Node), Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-28-review-habit-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only.
- Every record is scoped by the signed-in User.
- Contracts live in `packages/shared` as zod schemas.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- `mode` is the only thing the client chooses; anything else is ignored.
- Old stored Reports must still parse.

## Test Strategy

| Scenario                   | Unit                         | Integration                 | E2E                                                         |
| -------------------------- | ---------------------------- | --------------------------- | ----------------------------------------------------------- |
| Review lesson on due items | `learner-brief.spec.ts` (T1) | `room-token.spec.ts` (T1)   | start panel shows Ôn lại and the token carries the due item |
| Streak                     | `streak.spec.ts` (T3)        | `start-panel.spec.tsx` (T3) | two days in a row show 2                                    |
| Reminder file              | `reminder-ics.spec.ts` (T4)  | `start-panel.spec.tsx` (T4) | download has a daily rule                                   |
| Level check                | `report-models.spec.ts` (T5) | `reports.spec.ts` (T5)      | report shows three scores                                   |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-review-habit pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-review-habit/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- Two lessons on one day count once in the streak.
- A lesson at 23:59 local time counts for that day.
- No due items: no Ôn lại button.
- `?mode=admin` gives 400, not a lesson.
- An old brief version from a running backend: the Agent ignores it safely.

### Task 1: Token mode and review brief

**Files:** `packages/shared/src/room-token.ts`, `learner-brief.ts`, `apps/backend/src/livekit/room-token.controller.ts`, `room-token.service.ts`, `learner/learner.service.ts`

**Interfaces:** Produces `lessonModeSchema = z.enum(["lesson","review","assessment"])`; `learnerBriefSchema` gains optional `focus`; `LearnerService.briefFor(userId, now, focus?)` returns only due items, `lapses > 0` first.

- [x] Write the failing tests:
  - `mode=review` metadata has `focus: "review"` and only due items
  - an item missed before comes before one never missed
  - an unknown mode is 400
  - the request body still cannot choose a room or an identity
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 2: Tutor in review

**Files:** `apps/agent/src/learner-brief.ts`, `tutor-instructions.ts`

**Interfaces:** Consumes `brief.focus`.

- [x] Write the failing tests:
  - with `focus: "review"` the instructions contain `Ask a short situation so the User recalls the item, do not say it first.`
  - without focus the instructions are unchanged
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 3: Streak and review button

**Files:** `apps/frontend/src/habit/streak.ts`, `conversation/start-panel.tsx`, `conversation/room-token-source.ts`

**Interfaces:** Produces `streakOf(conversations: ConversationSummary[], today: Date): number` counting days with a Conversation of 180 s or more, ending today or yesterday. `createRoomTokenSource(fetch, mode)`.

- [x] Write the failing tests:
  - two consecutive days give 2; a gap gives 1; a 60 s Conversation does not count
  - Ôn lại shows only when `/api/learner/items` has a `due` item (needs batch 2 Task 2)
  - after 3 days without a lesson the start panel suggests Ôn lại
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 4: Reminder file

**Files:** `apps/frontend/src/habit/reminder-ics.ts`, `start-panel.tsx`

**Interfaces:** Produces `reminderIcs(time: "HH:MM", now: Date): string`.

- [x] Write the failing tests:
  - contains `BEGIN:VEVENT` and `RRULE:FREQ=DAILY`
  - starts today when the time is ahead, else tomorrow
  - lines end with CRLF
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 5: Level check

**Files:** `packages/shared/src/conversation-report.ts`, `apps/backend/src/reports/*`, `apps/agent/src/tutor-instructions.ts`, `prisma/schema.prisma` (`Conversation.mode`)

**Interfaces:** Produces optional `report.level = {expression: 1..5, vocabulary: 1..5, grammar: 1..5}`.

- [x] Write the failing tests:
  - a report without `level` still parses
  - an assessment Conversation asks the report model for a level
  - the fake model returns 3, 3, 3
  - the report page shows `Diễn đạt 3/5`
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 6: End-to-end scenarios

No production code.

- [x] Write one Playwright test per Test Strategy row in `e2e/tests/review-habit.spec.ts`, from the spec's wording
- [x] Run `pnpm test:e2e`; expect PASS
- [x] Break each behavior, see its test FAIL, restore
- [x] Run `pnpm sonar`; fix every open issue
- [ ] Commit (waiting for the human)
