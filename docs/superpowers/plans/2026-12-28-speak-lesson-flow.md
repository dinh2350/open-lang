# Speak lesson flow, batch 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: executing-plans. Steps use checkbox syntax.

**Goal:** The tutor runs a Speak-like lesson by voice: hint and retry, a four-step sentence drill, a short use of the sentences, one takeaway, and listening practice on request.

**Architecture:** Instructions only. New `apps/agent/src/lesson-flow.ts` holds the lines; `tutor-instructions.ts` includes them; `learner-brief.ts` gets one line. No tool, backend, database or UI change.

**Spec:** docs/superpowers/specs/2026-12-28-speak-lesson-flow-design.html (written after the code, waiting for review).

## Design (agent's calls)

- Hint first, the better sentence after a second miss or on request. One mistake per turn.
- Drill: repeat, fill the gap, say from the Vietnamese meaning, swap one word.
- The tutor proposes a work situation when the User has no topic; with learning items it offers one first.
- Listening practice only when the User asks, so "never open the panel on your own" still holds.

## Test Strategy

| Scenario                                                | Unit                                | Integration                           | E2E                                |
| ------------------------------------------------------- | ----------------------------------- | ------------------------------------- | ---------------------------------- |
| Tutor gets the new lesson rules, in both note orders    | `test/lesson-flow.spec.ts` (Task 1) | existing Agent session tests (Task 1) | existing Playwright suite (Task 1) |
| Tutor offers a learning item when the User has no topic | `test/lesson-flow.spec.ts` (Task 1) | existing learner-memory tests         | existing Playwright suite          |

**Unit run:** `pnpm exec vitest run apps/agent`
**Integration run:** `pnpm test`
**E2E run:** `pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-speak-lesson-flow/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** none — the Agent runs from TypeScript source
**Sonar run:** `pnpm sonar`

## Review Focus

- Gemini Live may not keep the drill's one-step-per-turn order (only a real lesson shows it).
- A hint instead of the answer may frustrate a beginner.
- setPanel "closed" before the passage may not happen before the audio starts.
- A longer prompt may weaken the existing note rules.
- A User who only wants one quick phrase must not be forced through four steps.

### Task 1: Lesson flow instructions

- [ ] Write `apps/agent/test/lesson-flow.spec.ts`, run it, expect FAIL
- [ ] Add `LESSON_FLOW_LINES` in `apps/agent/src/lesson-flow.ts`, include it, adjust the correction line and the learner brief
- [ ] Run the unit run, expect PASS, then the gates

## Later batches (not planned in detail yet; each needs its own design)

2. Screens: end-of-lesson summary, progress page (learned, learning, due), tap a word, hide/show text, speed control.
3. Review: practise-your-mistakes lesson, level check, streak and reminders.
4. Content: learning path, themed courses, roleplay list with tasks, saved lines.
5. Voice tech: pronunciation scoring, turn detection for pauses, split listen/judge/speak.
6. Not buildable as code alone or not for personal use: teacher videos, leagues, community, payments, referrals, gifts, business portal.
