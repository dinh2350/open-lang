# UI Refresh Implementation Plan

**Goal:** Make every page readable and clearly ranked without changing behaviour.

**Spec:** docs/superpowers/specs/2026-12-28-ui-refresh-design.html

## Test Strategy

| Scenario                        | Unit                      | Integration | E2E                    |
| ------------------------------- | ------------------------- | ----------- | ---------------------- |
| Gửi shows its whole label       | —                         | —           | `layout.spec` (Task 4) |
| Phone nav is one row            | —                         | —           | `layout.spec` (Task 4) |
| A topic counts its lessons done | `path-page.spec` (Task 3) | —           | —                      |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-28-ui-refresh pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-28-ui-refresh/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Tasks

- [x] 1. Colour tokens and page background (`index.css`; update `theme-mode.spec.ts`).
- [x] 2. Header and nav (`app-header.css`, `nav-link.tsx`).
- [x] 3. Page shell and the pages: Học, Lộ trình, Kho từ, Hỏi gia sư, Đã học, Lịch sử, Đố, controls.
- [x] 4. `e2e/tests/layout.spec.ts`: red on the old layout, green after.
