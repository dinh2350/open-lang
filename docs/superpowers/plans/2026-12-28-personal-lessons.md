# Personal lessons and progress (batch 6) Implementation Plan

**Goal:** Lessons written for the User, and a view of their progress.

**Spec:** docs/superpowers/specs/2026-12-28-personal-lessons-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only.
- Every record is scoped by the signed-in User; contracts are zod schemas in `packages/shared`.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- The writer model is picked by `LEARNER_PROVIDER` and `LEARNER_MODEL`.

## Test Strategy

| Scenario               | Unit                    | Integration                | E2E                                |
| ---------------------- | ----------------------- | -------------------------- | ---------------------------------- |
| Write, read, delete    | `lesson-writer.spec.ts` | `user-lessons-api.spec.ts` | a written lesson is listed         |
| Learn a written lesson | `lesson-brief.spec.ts`  | `room-token.spec.ts`       | tutor metadata holds its sentences |
| Progress               | -                       | `progress-api.spec.ts`     | weeks and missed items are shown   |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-personal-lessons pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-personal-lessons/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Tasks

- [x] Writer model (fake, Google, OpenAI) and `/api/lessons/mine`
- [x] Token and Agent take a written lesson
- [x] "Bài của tôi" on the path page
- [x] `/api/learner/progress` and the Progress section
- [x] End-to-end scenarios, each seen to fail
