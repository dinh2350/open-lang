# More content (batch 8) Implementation Plan

**Goal:** Forty lessons with role plays, a word bank, and a text chat with the tutor.

**Spec:** docs/superpowers/specs/2026-12-28-more-content-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only; no copy says "luyện".
- Contracts are zod schemas in `packages/shared`.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- The human approves lesson and word texts before they are merged.

## Test Strategy

| Scenario  | Unit                   | Integration           | E2E                                |
| --------- | ---------------------- | --------------------- | ---------------------------------- |
| Role play | `lesson-brief.spec.ts` | `room-token.spec.ts`  | the tutor is told to play the part |
| Word bank | `words.spec.ts`        | `words-page.spec.tsx` | a pack's quiz marks a right answer |
| Chat      | `chat-tutor.spec.ts`   | `chat-api.spec.ts`    | a question gets an answer          |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-more-content pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-more-content/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Tasks

- [x] Forty lessons, ten topics, role plays
- [x] Word bank page
- [x] `/api/chat` and the chat page
- [x] End-to-end scenarios, each seen to fail
