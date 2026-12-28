# Habit extras (batch 9) Implementation Plan

**Goal:** A forgiving streak, XP, and a first-time suggestion.

**Spec:** docs/superpowers/specs/2026-12-28-habit-more-design.html

## Global Constraints

- New UI copy is Vietnamese; no copy says "luyện".
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.

## Test Strategy

| Scenario         | Unit             | Integration             | E2E                        |
| ---------------- | ---------------- | ----------------------- | -------------------------- |
| Forgiven day, XP | `streak.spec.ts` | `start-screen.spec.tsx` | streak across a missed day |
| First visit      | -                | `start-panel.spec.tsx`  | a new User sees the hint   |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-habit-more pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-habit-more/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Tasks

- [x] Forgiving streak and XP
- [x] First-visit hint
- [x] End-to-end scenarios, each seen to fail
