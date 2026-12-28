# Voice technology (batch 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: executing-plans or subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. Do not start before the human approves the spec.

**Goal:** Hear yourself again, and measure before building scoring or a new voice pipeline.

**Architecture:** Local `MediaRecorder` on the User’s own track; two spikes that write numbers to the evidence folder.

**Tech Stack:** TypeScript, NestJS + Prisma, React + Astryx only, LiveKit Agents (Node), Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-28-voice-tech-design.html

## Global Constraints

- New UI copy is Vietnamese; UI components come from Astryx only.
- Every record is scoped by the signed-in User.
- Contracts live in `packages/shared` as zod schemas.
- No `NOSONAR`, `@ts-ignore`, lint or Sonar exclusions.
- Audio never leaves the browser in product code.
- Spike code is throwaway and not committed to `apps/`.

## Test Strategy

| Scenario              | Unit                             | Integration                  | E2E                                |
| --------------------- | -------------------------------- | ---------------------------- | ---------------------------------- |
| Hear my last sentence | `use-my-recording.spec.tsx` (T1) | `controls-bar.spec.tsx` (T1) | after speaking, Nghe lại tôi plays |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-voice-tech pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-voice-tech/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- Mic permission denied: no recording button.
- Mic muted: nothing recorded.
- A long turn: keep only the last 30 seconds.
- Leaving the page frees the recording.
- A browser without MediaRecorder: the button is hidden.

### Task 1: Replay my voice

**Files:** `apps/frontend/src/conversation/use-my-recording.ts`, `controls-bar.tsx`

**Interfaces:** Produces `useMyRecording(): {url: string|null, isSupported: boolean}` from the local mic track and `ActiveSpeakersChanged`.

- [x] Write the failing tests:
  - a finished turn gives a url
  - the next turn revokes the old url
  - unmount revokes
  - nothing is sent over the network
- [x] Run `pnpm test`; expect these to FAIL
- [x] Implement until they pass
- [x] Run `pnpm check`; expect PASS
- [ ] Commit (waiting for the human)

### Task 2: Spike: pronunciation scoring

**Not run:** it needs 20 recordings by the human. See `pronunciation.md` in the spikes folder.

**Files:** `docs/superpowers/evidence/2026-12-28-voice-spikes/pronunciation.md`

**Interfaces:** Produces recall and false-alarm rate per method. Pass: recall >= 70%, false alarms < 10%. A product feature needs a new approved spec.

- [ ] Write the failing tests:
  - not a test: 20 recordings by the human, half with a dropped final sound
- [ ] Run `pnpm test`; expect these to FAIL
- [ ] Implement until they pass
- [ ] Run `pnpm check`; expect PASS
- [ ] Commit

### Task 3: Spike: interruptions, realtime against pipeline

**Half run:** realtime measured; pipeline hit the model quota. See `turns.md`.

**Files:** `docs/superpowers/evidence/2026-12-28-voice-spikes/turns.md`

**Interfaces:** Produces cut-off count and reply delay for each mode over 10 sentences with 1 to 3 s pauses.

- [ ] Write the failing tests:
  - not a test: record the runs and the settings used
- [ ] Run `pnpm test`; expect these to FAIL
- [ ] Implement until they pass
- [ ] Run `pnpm check`; expect PASS
- [ ] Commit

### Task 4: End-to-end scenarios

No production code.

- [x] Write one Playwright test per Test Strategy row in `e2e/tests/voice-tech.spec.ts`, from the spec's wording
- [x] Run `pnpm test:e2e`; expect PASS
- [x] Break each behavior, see its test FAIL, restore
- [x] Run `pnpm sonar`; fix every open issue
- [ ] Commit (waiting for the human)
