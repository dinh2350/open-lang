# Learn from mistakes and test out: implementation plan

> Executed natively in one session with executing-plans.

**Goal:** Mistakes are found after each Conversation, come back at the start of the next lesson, turn into a practice lesson when they repeat, and a topic already known can be skipped.

**Architecture:** The order of a path stays fixed. The model that already judges an ended Conversation (`LearnerModel`) also lists mistakes. They are stored as `Mistake` rows, and their fixes as `LearnerItem`s on the existing review schedule.

**Spec:** docs/superpowers/specs/2026-12-30-learn-from-mistakes-design.html

## Global constraints

- No new dependency. New screen text is Vietnamese.
- At most 5 mistakes a Conversation, 2 warm-up sentences, a practice after 3 Conversations, done after 3 turns of the User.
- What the model quotes has to be in a turn of the User, or it is dropped.

## Test Strategy

| Scenario                                                   | Unit                     | Integration                  | E2E                           |
| ---------------------------------------------------------- | ------------------------ | ---------------------------- | ----------------------------- |
| A mistake is stored in its group, an invented one is not   | `learner-models.spec.ts` | `mistakes.spec.ts`           | — (the stack judges nothing)  |
| The next lesson starts with two past mistakes              | `warm-up.spec.ts`        | `learner-brief.spec.ts`      | `learn-from-mistakes.spec.ts` |
| A repeated mistake offers a practice, which goes once done | `practice-card.spec.tsx` | `practice-api.spec.ts`       | `learn-from-mistakes.spec.ts` |
| Passing the test of a topic skips it                       | `path-page.spec.tsx`     | —                            | `learn-from-mistakes.spec.ts` |
| The real model finds mistakes and leaves correct sentences | —                        | `learner-model.live.spec.ts` | —                             |

**Format, lint, typecheck, unit, integration:** `pnpm check`
**Sonar:** `pnpm sonar`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-30-learn-from-mistakes pnpm test:e2e`

## Tasks

- [x] 1. `packages/shared/src/mistakes.ts`: groups, practice schemas; `warmUp` in the learner brief
- [x] 2. Migration: `Mistake`, `LearnerItem.fromMistake`, `UserLesson.mistakeGroup`
- [x] 3. The learner model lists mistakes; `LearnerService` checks and stores them
- [x] 4. `briefFor` gives the warm-up; the Agent starts a lesson with it
- [x] 5. `GET` and `POST /api/learner/practice`; the lesson writer writes for a group
- [x] 6. The practice card on the Start screen
- [x] 7. A passed topic test skips the topic; the path page says so
- [x] 8. Live check of the real model; end-to-end scenarios
