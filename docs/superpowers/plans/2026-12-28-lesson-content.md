# Lesson content (batch 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: executing-plans or subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. Do not start before the human approves the spec.

**Goal:** A path of work-English lessons, silent practice and typing.

**Architecture:** Static catalog in `packages/shared/src/lessons.ts`; the token call carries `lessonId`, validated against the catalog; quizzes run in the browser on learner items.

**Tech Stack:** TypeScript, NestJS + Prisma, React + Astryx only, LiveKit Agents (Node), Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-28-lesson-content-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only.
- Every record is scoped by the signed-in User.
- Contracts live in `packages/shared` as zod schemas.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- Depends on batch 2 Task 2 (learner items) and batch 3 Task 1 (token query).
- The human approves the text of each topic before it ships.

## Test Strategy

| Scenario                      | Unit                       | Integration                       | E2E                              |
| ----------------------------- | -------------------------- | --------------------------------- | -------------------------------- |
| Start a lesson from the path  | `lessons.spec.ts` (T1)     | `room-token.spec.ts` (T2)         | tutor metadata names the lesson  |
| Lesson marked done            | `path-page.spec.tsx` (T3)  | `conversations.spec.ts` (T2)      | tick appears after a lesson      |
| Type instead of speaking      | `text-input.spec.tsx` (T4) | `conversation-page.spec.tsx` (T4) | stand-in tutor receives the line |
| Vocabulary and listening quiz | `quiz.spec.ts` (T5)        | `quiz-page.spec.tsx` (T5)         | a right answer is marked right   |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-lesson-content pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-lesson-content/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- Unknown `lessonId` gives 400.
- Fewer than 4 learner items: the quiz says how many are missing.
- A browser without speechSynthesis: listening quiz is hidden.
- A lesson under 180 s is not marked done.
- Typing an empty line sends nothing.

### Task 1: Catalog

**Files:** `packages/shared/src/lessons.ts`, `index.ts`

**Interfaces:** Produces `lessonSchema = {id, topic, title, goal, sentences: 3..6 of {english, meaning}, tasks: 2..3 strings}`, `LESSONS`, `lessonById(id)`. Topics: meetings, work chat, small talk, four lessons each.

- [x] Write the failing tests:
  - every lesson parses
  - ids are unique
  - each topic has four lessons
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 2: Lesson in the Conversation

**Files:** `room-token.service.ts`, `prisma/schema.prisma` (`Conversation.lessonId String?`), `apps/agent/src/lesson-brief.ts`, `conversation-agent.ts`

**Interfaces:** Produces dispatch metadata `{...brief, lessonId}`; `lessonInstructions(lesson): string[]`.

- [x] Write the failing tests:
  - a known id is stored and sent
  - an unknown id is 400
  - the instructions list each sentence on one line and say `Teach these sentences in order.`
  - no lessonId leaves the instructions unchanged
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 3: Path page

**Files:** `apps/frontend/src/lessons/path-page.tsx`, `app.tsx`, `app-nav.tsx`

**Interfaces:** Consumes `LESSONS` and `ConversationSummary.lessonId`.

- [x] Write the failing tests:
  - lessons are grouped by topic
  - a lesson with a 180 s Conversation shows `Đã xong`
  - any lesson can be opened
  - the lesson screen lists its tasks as checkboxes
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 4: Text input

**Files:** `apps/frontend/src/conversation/text-input.tsx`, `side-panel.tsx`

**Interfaces:** Consumes `useAskTutor` (batch 2 Task 4).

- [x] Write the failing tests:
  - Enter sends and clears
  - an empty line sends nothing
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 5: Quizzes

**Files:** `apps/frontend/src/lessons/quiz.ts`, `quiz-page.tsx`

**Interfaces:** Produces `buildQuiz(items: LearnerItemView[], random: () => number): {prompt: string, choices: string[], answer: number}[]`.

- [x] Write the failing tests:
  - four distinct choices with the answer among them
  - fewer than 4 items gives `[]`
  - the listening quiz calls `speechSynthesis.speak` with the English
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 6: End-to-end scenarios

No production code.

- [x] Write one Playwright test per Test Strategy row in `e2e/tests/lesson-content.spec.ts`, from the spec's wording
- [x] Run `pnpm test:e2e`; expect PASS
- [x] Break each behavior, see its test FAIL, restore
- [x] Run `pnpm sonar`; fix every open issue
- [ ] Commit (waiting for the human)
