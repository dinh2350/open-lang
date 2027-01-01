# Content in the database, with an Admin page: Implementation Plan

> **For agentic workers:** use executing-plans. Steps are per task: failing test, code, passing test, commit.

**Goal:** Paths and lessons live in Postgres, Admins manage them (and Users) on the web, and learners get a new course of 641 topics in place of the test lessons.

**Architecture:** Four tables (path, stage, topic, lesson). `CatalogModule` serves published content to Members and everything to Admins. The Agent gets the whole lesson in its brief, so neither it nor the frontend carries a catalog. Topic tests are derived, not stored.

**Tech Stack:** NestJS 12, Prisma 7, React 19 with Astryx and TanStack Query, zod, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2027-01-01-content-admin-design.html

## Global Constraints

- UI copy is Vietnamese, works at 320-1920px and by keyboard. UI is Astryx only.
- Members never get a draft, not even by its id.
- Text the tutor is told comes only from the database.
- Nothing of the books, and no lesson content, goes into git.
- A lesson has 3-8 sentences and 2-3 tasks. Import files are at most 2 MB.
- Everything imported is a draft and not teacher-reviewed. An import never changes what is there.

## Test Strategy

| Scenario                                                | Unit                        | Integration                     | E2E                         |
| ------------------------------------------------------- | --------------------------- | ------------------------------- | --------------------------- |
| A Member sees only published lessons                    | —                           | `catalog-api.spec.ts` (2)       | `admin-content.spec.ts` (7) |
| An edited sentence is what the tutor teaches            | `lesson-brief.spec.ts` (4)  | `room-token.spec.ts` (4)        | `admin-content.spec.ts` (7) |
| Publishing a topic shows it at once                     | —                           | `admin-catalog-api.spec.ts` (3) | `admin-content.spec.ts` (7) |
| Importing twice adds nothing and keeps edits            | `catalog-admin.spec.ts` (1) | `catalog-import.spec.ts` (3)    | `admin-content.spec.ts` (7) |
| One bad lesson: nothing is imported, the error names it | `catalog-admin.spec.ts` (1) | `catalog-import.spec.ts` (3)    | —                           |
| A Member cannot use the Admin API                       | —                           | `admin-catalog-api.spec.ts` (3) | —                           |
| Users are still managed                                 | —                           | `admin-users.spec.ts`           | `admin-users.spec.ts`       |

**Unit run:** `pnpm test`
**Integration run:** `pnpm --filter @open-lang/backend exec vitest run`
**E2E run:** `pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2027-01-02-content-admin/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- Two Admins save the same lesson: the second is told, and overwrites nothing (Task 3).
- A lesson is hidden while a Member has it open or in their history: no crash, the title is gone (Tasks 2, 5).
- A Member follows a path that is hidden or gone: they are asked again (Task 5).
- No content is published yet: the path page says so and a free talk still starts (Task 5).
- A try of a draft by an Admin never counts once it is published (Task 4).

## Tasks

### Task 1: The shared contract

`packages/shared/src/catalog.ts`: `Lesson` (id, kind `lesson|role_play|test`, topicId, support 1-4, title, goal, isReviewed, sentences, tasks, role?), `PathSummary`, `PathOutline`, `nextLesson(outline, passed, support)`, `startSupport(level, selfLevel)`, `recommendedPath(goal, selfLevel)`, `topicTestOf(topic, lessons)`. `catalog-admin.ts`: the Admin requests, the tree and `importFileSchema`. `lesson-progress.ts`: each entry carries `pathSlug`, `topicId`, `kind`, `title`, `sentenceCount`.

### Task 2: Tables and what Members read

Migration `20270102000000_add_catalog` adds the tables and clears what points at the old lessons. `GET /api/catalog/paths`, `/paths/:slug`, `/lessons/:id`, `/stages/:id/sentences`.

### Task 3: What Admins do

`/api/admin/catalog`: tree, topic, create, edit, delete, order, publish and hide by lesson, topic, stage or path, import with a dry run.

### Task 4: Lessons reach the tutor

Room Token and progress read the database; the brief carries the lesson; the Agent's own catalog goes. An Admin's try of a draft is stored without its id.

### Task 5: The learner's pages

Path page, `/lessons/:slug` for the extra paths, start screen, questions, dictation, history and report read the API.

### Task 6: The Admin pages

Content: tree, topic, lesson editor, publish, import. Users: same area, in Vietnamese.

### Task 7: End-to-end scenarios, docs, and the old lessons' removal

One test per E2E row; old test content and its tests deleted; docs/deploy.md says how to import.
