# UI like the best apps: implementation plan

> Executed natively in one session with executing-plans.

**Goal:** Every feature stays; the screens are laid out the way Speak, Babbel, Duolingo, ChatGPT and Linear do it.

**Spec:** docs/superpowers/specs/2026-12-30-ui-like-the-best-apps-design.html

## Global constraints

- No new dependency. Colors through the theme's variables, in light and dark mode.
- One primary button a screen. No sideways scroll at 375 px.
- Accessible names and roles stay, except the English ones that become Vietnamese.

## Test Strategy

| Scenario                                | Unit                                             | Integration | E2E                                     |
| --------------------------------------- | ------------------------------------------------ | ----------- | --------------------------------------- |
| Nav at the side, or at the foot         | `app-header.spec.tsx`                            | —           | `layout.spec.ts`, `page-header.spec.ts` |
| No nav during a lesson                  | —                                                | —           | `lesson-screen.spec.ts`                 |
| Start screen: next lesson first         | `start-panel.spec.tsx`, `streak.spec.ts`         | —           | `layout.spec.ts`, `office-path.spec.ts` |
| Path: the topic of the next lesson open | `path-page.spec.tsx`                             | —           | `office-path.spec.ts`                   |
| Report and Đã học in tiles and bars     | `report-page.spec.tsx`, `progress-page.spec.tsx` | —           | `tutor-notes.spec.ts`                   |
| History names the lesson                | `history-page.spec.tsx`                          | —           | `tutor-notes.spec.ts`                   |

**Format, lint, typecheck, unit, integration:** `pnpm check`
**Sonar:** `pnpm sonar`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-30-ui-like-the-best-apps pnpm test:e2e`

## Tasks

- [x] 1. Tests that ran out of time on GitHub get more of it
- [x] 2. Shell: side bar, bottom bar, none in a lesson; icons
- [x] 3. Start screen: hero, tutor picker, activities, habit column
- [x] 4. Path page: rail of lessons in folding topics
- [x] 5. Lesson screen: dock with icons, tasks in a card
- [x] 6. Report, Đã học, Lịch sử
- [x] 7. Sign-in screens, and Vietnamese for what is still English
- [x] 8. End-to-end scenarios and screenshots in both modes
