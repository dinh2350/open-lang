# Office Path Implementation Plan

> **For agentic workers:** executed inline with executing-plans, test first.

**Goal:** The path runs through four stages of office English, each sentence with a recorded source, and the Start screen shows the next lesson.

**Architecture:** `shared` holds the stages, the lessons with their sources, and the pure rules (next lesson, suggested stage). The backend adds the latest level check to the progress. The Agent adds one line per stage. The frontend shows the stages and the next lesson.

**Tech Stack:** zod, NestJS + Prisma, LiveKit Agents, React + Astryx + TanStack Query, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-29-office-path-design.html

## Global Constraints

- The 40 lessons of today keep their ids and their progress.
- Every office sentence has a source and says whether it is quoted, adapted or new; an adapted one keeps the original.
- Nothing is locked. A topic without lessons shows "Đang soạn" and has no link.
- No text under `frontend/src` contains "luyện".
- No database change.

## Test Strategy

| Scenario                                    | Unit                                              | Integration              | E2E                       |
| ------------------------------------------- | ------------------------------------------------- | ------------------------ | ------------------------- |
| Lộ trình shows four stages and drafts       | `office-path.spec` (T1), `path-page.spec` (T4)    | —: no boundary crossed   | `office-path.spec` (T5)   |
| A finished lesson moves the Start screen on | `office-path.spec` (T1), `start-screen.spec` (T4) | `progress-api.spec` (T2) | `office-path.spec` (T5)   |
| A level check moves the suggested stage     | `office-path.spec` (T1)                           | `progress-api.spec` (T2) | `office-path.spec` (T5)   |
| The tutor speaks to suit the stage          | `lesson-brief.spec` (T3)                          | `lesson-brief.spec` (T3) | —: no real voice in tests |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-29-office-path pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-29-office-path/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- The history fails to load: no next lesson, Bắt đầu still works (T4).
- The level fails to load: the next lesson counts from stage 1 (T4).
- A later level check has no scores: the last one that has them counts (T2).
- Everything is done: the Start screen says so and links to the path (T4).
- Another User's level check is never used (T2).

## Tasks

- [x] 1. `shared`: `OFFICE_STAGES`, `OFFICE_SOURCES`, `OFFICE_CREDITS`, office lessons in `LESSONS` and `TOPIC_TESTS` with `stage`; `suggestedStage(level: Level | null): Stage`; `nextLesson(done: ReadonlySet<string | undefined>, from: Stage): Lesson | undefined`; a vocabulary test over NGSL and BSL.
- [x] 2. `progressSchema.level: Level | null` and `LearnerService.progressFor`.
- [x] 3. `lessonInstructions` adds the line of the stage.
- [x] 4. `PathPage` by stages, "Bài khác", "Nguồn nội dung"; `useNextLesson()` and the next lesson in `StartPanel`.
- [x] 5. End-to-end scenarios.
