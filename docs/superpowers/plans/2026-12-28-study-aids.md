# Study aids (batch 7) Implementation Plan

**Goal:** Translate and hear a tutor line again, practise a sentence on a card, match pairs.

**Spec:** docs/superpowers/specs/2026-12-28-study-aids-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only; no copy says "luyện".
- Every record is scoped by the signed-in User; contracts are zod schemas in `packages/shared`.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- The translator is picked by `LEARNER_PROVIDER` and `LEARNER_MODEL`.

## Test Strategy

| Scenario               | Unit                 | Integration                 | E2E                                |
| ---------------------- | -------------------- | --------------------------- | ---------------------------------- |
| Translate a tutor line | `translator.spec.ts` | `translate-api.spec.ts`     | the meaning appears under the line |
| Sentence card          | `matched-words.spec` | `transcript-panel.spec.tsx` | words light up as the User reads   |
| Matching quiz          | `quiz.spec.ts`       | `quiz-page.spec.tsx`        | four pairs matched                 |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-study-aids pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-study-aids/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Tasks

- [x] `/api/translate` with fake, Google and OpenAI translators
- [x] "Dịch" and "Nghe lại" on each tutor line
- [x] Sentence card
- [x] Matching quiz
- [x] End-to-end scenarios, each seen to fail
