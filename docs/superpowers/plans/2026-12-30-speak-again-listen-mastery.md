# Speak again, listen and mastery: implementation plan

> Executed natively in one session with executing-plans.

**Goal:** Reports that survive a busy model, a talk told three times, dictation, and lessons that are done only once the learner says the sentences unprompted.

**Spec:** docs/superpowers/specs/2026-12-30-speak-again-listen-mastery-design.html

## Test Strategy

| Scenario                                       | Unit                                     | Integration                   | E2E                          |
| ---------------------------------------------- | ---------------------------------------- | ----------------------------- | ---------------------------- |
| The main model hangs, the Report still arrives | `google-fallback.spec.ts`                | one real call                 | — (the stack uses fake ones) |
| A talk told three times                        | `retell-card.spec.tsx`, `retell.spec.ts` | `room-token.spec.ts`          | `speak-again.spec.ts`        |
| Dictation marks the missed word                | `dictation-page.spec.tsx`                | —                             | `speak-again.spec.ts`        |
| Only an unprompted sentence counts             | `sentence-match.spec.ts`                 | `lesson-progress-api.spec.ts` | `office-path.spec.ts`        |

**Format, lint, typecheck, unit, integration:** `pnpm check`
**Sonar:** `pnpm sonar`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-30-speak-again pnpm test:e2e`

## Tasks

- [x] 1. `apps/backend/src/reports/google-client.ts`: `withFallback(client, fallbackModel)`; used wherever a `GoogleGenAI` is made
- [x] 2. `packages/shared/src/sentence-match.ts`: `heardWords`, `saysSentence`; `lesson-progress.ts`: `saidAlone`, `isLessonDone`, schemas
- [x] 3. `GET /api/learner/lessons`
- [x] 4. Path page, next lesson and Report page use what was said
- [x] 5. Mode `retell`: migration, shared, backend, Agent instructions
- [x] 6. Retell card in the Conversation, button on the Start panel
- [x] 7. Dictation page `/listening`
- [x] 8. End-to-end scenarios
