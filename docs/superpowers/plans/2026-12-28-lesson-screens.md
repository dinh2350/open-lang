# Lesson screens (batch 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: executing-plans or subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. Do not start before the human approves the spec.

**Goal:** Show what a lesson produced and give help during it.

**Architecture:** New read endpoint for learner items; report stats computed from stored turns; in-lesson help sends text to the Agent over `lk.chat`; a `showCard` RPC tool only if the spike passes.

**Tech Stack:** TypeScript, NestJS + Prisma, React + Astryx only, LiveKit Agents (Node), Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-28-lesson-screens-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only.
- Every record is scoped by the signed-in User.
- Contracts live in `packages/shared` as zod schemas.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- Read endpoints never accept a userId from the client.

## Test Strategy

| Scenario                                  | Unit                                                | Integration                       | E2E                               |
| ----------------------------------------- | --------------------------------------------------- | --------------------------------- | --------------------------------- |
| Turn count and spoken time after a lesson | `conversations.spec.ts` (T1)                        | `conversations-api.spec.ts` (T1)  | report page shows both            |
| Learned page groups items                 | `learner-items.spec.ts` (T2)                        | `progress-page.spec.tsx` (T2)     | overdue item is under Đến hạn     |
| Hide and show the transcript              | `transcript-panel.spec.tsx` (T3)                    | `conversation-page.spec.tsx` (T3) | text blurs and returns            |
| Tap a word, slow down                     | `transcript-panel.spec.tsx` (T4)                    | `conversation-page.spec.tsx` (T4) | stand-in tutor receives the text  |
| Speaking card                             | `panel-tool.spec.ts` style `card-tool.spec.ts` (T6) | `conversation-page.spec.tsx` (T6) | card appears and words turn green |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-lesson-screens pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-lesson-screens/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- A Conversation with turns that have no end time: spoken time shows a dash, not 0.
- A User with no learner items: the page explains, not an empty screen.
- Tapping a word while the tutor speaks interrupts it: the reply must still make sense.
- Punctuation in a tapped word ("deadline,"): sent without it.
- A card sentence repeated with words out of order: only the in-order words turn green.

### Task 1: Lesson stats

**Files:** `packages/shared/src/conversation-report.ts`, `apps/backend/src/conversations/conversations.service.ts`, `apps/frontend/src/conversations/report-page.tsx`

**Interfaces:** Produces `conversationStatsSchema = {userTurns: int>=0, spokenSeconds: number|null}`; `ConversationDetail.stats`.

- [x] Write the failing tests:
  - two user turns of 3 s and 5 s give `{userTurns: 2, spokenSeconds: 8}`
  - one user turn without `endedAt` gives `spokenSeconds: null`
  - the report page shows `2 lượt nói`
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 2: Learned page

**Files:** `packages/shared/src/learner-items.ts`, `apps/backend/src/learner/learner.controller.ts`, `learner.service.ts`, `apps/frontend/src/progress/progress-page.tsx`, `app.tsx`, `conversations/app-nav.tsx`

**Interfaces:** Produces `GET /api/learner/items` -> `{items: {english, meaning, group: "due"|"learning"|"mastered", dueAt}[]}`; `LearnerService.itemsFor(userId, now)`. `due` when `dueAt <= now`, else `statusOf`.

- [x] Write the failing tests:
  - an item due yesterday is `due`; interval 8 and due tomorrow is `mastered`; interval 2 is `learning`
  - another User’s items are never returned
  - no token gives 401
  - empty list renders `Chưa có gì để ôn.`
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 3: Hide the transcript

**Files:** `apps/frontend/src/conversation/transcript-panel.tsx`, `transcript-panel.css`

**Interfaces:** Consumes nothing new. A button `Ẩn chữ`/`Hiện chữ` with `aria-pressed`.

- [x] Write the failing tests:
  - pressing `Ẩn chữ` marks every line hidden from view and from screen readers, pressing again restores
  - a line that arrives while hidden is hidden
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 4: Text help: tap a word, slow down

**Files:** `transcript-panel.tsx`, `controls-bar.tsx`, new `conversation/use-ask-tutor.ts`

**Interfaces:** Produces `useAskTutor(): (text: string) => Promise<void>` = `room.localParticipant.sendText(text, {topic: "lk.chat"})`.

- [x] Write the failing tests:
  - tapping `deadline,` sends `Từ "deadline" nghĩa là gì?`
  - `Nói chậm lại` sends `Bạn nói lại câu vừa rồi chậm hơn nhé.`
  - a failed send shows `Không gửi được. Hãy thử lại.`
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 5: Spike: is showCard reliable on Gemini Live

**Files:** `docs/superpowers/evidence/2026-12-28-lesson-screens/card-spike.md`

**Interfaces:** Produces a count of correct calls in 10 lessons with a throwaway tool. Fewer than 8: skip Task 6 and tell the human.

- [x] Write the failing tests:
  - not a test: record 10 runs with the sentence asked for and the call made
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit

### Task 6: Speaking card (only if Task 5 passed)

**Skipped:** the spike called `showCard` correctly in 7 of 10 lessons, below 8.

**Files:** `packages/shared/src/card.ts`, `apps/agent/src/card-tool.ts`, `apps/frontend/src/conversation/speaking-card.tsx`

**Interfaces:** Produces `CARD_RPC_METHOD = "showCard"`, `cardSchema = {english: string 1..120}`, `matchedWords(target: string, said: string): number` (count of leading target words said in order, ignoring case and punctuation).

- [ ] Write the failing tests:
  - `matchedWords("Could you help me?", "could you help")` is 3
  - `matchedWords("man bites dog", "dog bites man")` is 1
  - the card shows the sentence and marks matched words
  - the tool line follows the same note order as `setPanel`
- [ ] Run `pnpm test`; expect these to FAIL
- [ ] Implement until they pass
- [ ] Run `pnpm check`; expect PASS
- [ ] Commit

### Task 7: End-to-end scenarios

No production code.

- [x] Write one Playwright test per Test Strategy row in `e2e/tests/study-help.spec.ts`, from the spec's wording
- [x] Run `pnpm test:e2e`; expect PASS
- [x] Break each behavior, see its test FAIL, restore
- [x] Run `pnpm sonar`; fix every open issue
- [ ] Commit
