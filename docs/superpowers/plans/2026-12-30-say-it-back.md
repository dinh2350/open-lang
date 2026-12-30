# Say it back: implementation plan

> Executed natively in one session with executing-plans.

**Goal:** After a dictation sentence is checked, the Member records themselves reading it, hears it beside the model voice, and may turn on a hint of which words to hear again.

**Architecture:** All in the frontend. A hook records in memory; a lazily imported module runs `pronunciada` (WebAssembly) on the recording with sound targets made ahead of time by its Python package.

**Spec:** docs/superpowers/specs/2026-12-30-say-it-back-design.html

## Global constraints

- One new dependency: `pronunciada` 2.0.0, pinned; its model files are pinned to a commit.
- Never a score, a percentage or "bạn đọc đúng". New screen text is Vietnamese.
- The recording never leaves the browser, and recording works without the hint.

## Test Strategy

| Scenario                                                    | Unit                                      | Integration               | E2E                   |
| ----------------------------------------------------------- | ----------------------------------------- | ------------------------- | --------------------- |
| Record, hear it back, hear the model; freed on leaving      | `say-it-back.spec.tsx`                    | —                         | `say-it-back.spec.ts` |
| The microphone is refused or cannot record                  | `say-it-back.spec.tsx`                    | —                         | —                     |
| Words below 0.5 are offered, none flagged is not praise     | `words-to-hear-again.spec.ts`, page tests | —                         | —                     |
| The hint cannot load: recording still works                 | `say-it-back.spec.tsx`                    | —                         | `say-it-back.spec.ts` |
| Every dictation sentence has a target                       | `pronunciation-targets.spec.ts`           | —                         | —                     |
| The real model flags a mispronounced word in a real browser | —                                         | by hand, kept as evidence | — (45 MB download)    |

**Format, lint, typecheck, unit, integration:** `pnpm check`
**Sonar:** `pnpm sonar`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-30-say-it-back pnpm test:e2e`

## Tasks

- [x] 1. `scripts/pronunciation-targets/`: sentences and targets; the generated file and its coverage test
- [x] 2. `use-voice-recording.ts` and the "Đọc to câu này" card
- [x] 3. `words-to-hear-again.ts`: load, score, choose the words
- [x] 4. The hint on the card: switch, progress, words, failure
- [x] 5. End-to-end scenario, screenshots, the real model in a real browser
