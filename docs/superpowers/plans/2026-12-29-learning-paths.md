# Learning Paths Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Several learning paths, one suggested to each User by two questions, and a new path for beginners.

**Architecture:** The paths are code in `packages/shared`: a path lists stages, a stage lists topics, and a topic may be in several paths. The User row keeps the chosen path and how well the User says they speak. Progress stays per lesson, so it counts in every path that has the lesson.

**Tech Stack:** TypeScript, zod, NestJS + Prisma, React + Astryx UI, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-29-learning-paths-design.html

## Global Constraints

- Every new sentence names its source; word for word, or `adapted` with the original. None from the DK or Oxford books.
- UI copy is Vietnamese and never says "luyện".
- The Start screen fits 375 × 667 without scrolling, questions included.
- Conversations keep only `lessonId`; no change to old data.
- No commit before the human asks for one (their standing wish, over this skill).

## Test Strategy

| Scenario                                       | Unit                               | Integration                    | E2E                                  |
| ---------------------------------------------- | ---------------------------------- | ------------------------------ | ------------------------------------ |
| A beginner is led to the first beginner lesson | `learning-paths.spec.ts` (Task 1)  | `choose-path.spec.ts` (Task 2) | `learning-paths.spec.ts` (Task 4)    |
| An office worker is led to the office path     | `recommendedPath` table (Task 1)   | `path-questions.spec.tsx` (3)  | same file (Task 4)                   |
| Changing the path is remembered, progress kept | `nextLesson` across paths (Task 1) | `path-page.spec.tsx` (Task 3)  | same file (Task 4)                   |
| "Để sau" keeps today's behaviour               | —                                  | `path-questions.spec.tsx` (3)  | `registerAndOpenStart` in every test |

**Unit run:** `pnpm test`
**Integration run:** `none — the same Vitest run holds them`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-29-learning-paths pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-29-learning-paths/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- A saved path the app no longer has: the User is asked again (Task 2).
- A save that fails: the choice counts until the page is left, and the page says so (Task 3).
- A lesson opened by its address before a path is chosen: it starts, no questions (Task 3).
- A lesson in both paths, done in one: done in the other (Tasks 1 and 3).
- A quick second choice while the first is saving: the last one is kept (Task 3).

---

### Task 1: Paths and the beginner lessons (`packages/shared`)

**Files:** create `src/learning-paths.ts`, `src/beginner-stages.ts`, `src/beginner-lesson-texts.ts`, `test/learning-paths.spec.ts`; rename `office-lessons.ts` → `path-lessons.ts`, `office-sources.ts` → `lesson-sources.ts`; delete `office-path.ts`; modify `lessons.ts`, `office-stages.ts`, `index.ts`, `test/office-path.spec.ts`.

**Interfaces, produced:**

- `LEARNING_PATHS`, `type LearningPath`, `type LearningPathId = 'beginner' | 'office'`, `learningPathIdSchema`, `DEFAULT_PATH = 'office'`
- `selfLevelSchema`: `'none' | 'some' | 'chat'`; `type LearningGoal = 'daily' | 'work'`
- `learningPath(id): LearningPath`; `lessonsOfPath(path): readonly Lesson[]`
- `recommendedPath(goal, selfLevel): LearningPathId`
- `startStage(path, level: Level | null, selfLevel: SelfLevel | null): number`
- `nextLesson(path, done, from): Lesson | undefined`

- [ ] Write `test/learning-paths.spec.ts` (the spec's table, order, shared lessons, sources, 20 topics); run it, see it fail.
- [ ] Implement; `pnpm vitest run packages/shared` passes.
- [ ] Compare every new sentence with its source page by script.

### Task 2: Keep the choice (`apps/backend`)

**Files:** migration `add_user_learning_path`; modify `schema.prisma`, `users.service.ts`, `user.mapper.ts`, `auth.controller.ts`, shared `auth.ts`; create `test/choose-path.spec.ts`.

**Interfaces, produced:** `User.learningPath: LearningPathId | null`, `User.selfLevel: SelfLevel | null`; `changeSettingsRequestSchema` (any of `character`, `learningPath`, `selfLevel`, at least one), taken by `PATCH /api/auth/me`.

- [ ] Test: starts null; keeps both; changes only what is sent; 400 on an unknown path or an empty body; unknown saved path reads null. See it fail, implement, pass.

### Task 3: Questions, Start screen and path page (`apps/frontend`)

**Files:** create `lessons/path-questions.tsx`, `lessons/use-learning-path.ts`, `auth/use-settings.ts`, `test/path-questions.spec.tsx`; modify `auth-context.tsx`, `use-tutor.ts`, `use-next-lesson.ts`, `start-panel.tsx`, `conversation-page.tsx`, `path-page.tsx` and their tests.

- [ ] Tests first for the four scenarios and the Review Focus lines; implement; pass.

### Task 4: End-to-end scenarios

- [ ] `e2e/tests/learning-paths.spec.ts`: beginner, office worker, change of path; Start screen at 375 × 667 for each question. `registerAndOpenStart` presses "Để sau".
- [ ] Break the suggestion, see the test fail, restore.

## Addition: the path "Giao tiếp tự tin"

The spec left this path for a later batch. The human asked for it in this one (2026-12-29), so all three merge together.

- `confident`: 4 stages × 4 topics, 48 lessons, 128 sentences, all quoted from VOA pages. Nothing is taught again from the other two paths. Tutor support 3, 3, 4, 4.
- Suggested to someone who learns for daily talk and can already chat, from stage 1. This replaces "Từ đầu, chặng 4" in the spec's table.
- With three paths, no single one is right to offer after another, so a finished path leads to the choice of paths instead of to the office path.
- Tests: `learning-paths.spec.ts`, `path-words.spec.ts`, `path-questions.spec.tsx`, and e2e "someone who can chat is led to the path to talk with confidence".
