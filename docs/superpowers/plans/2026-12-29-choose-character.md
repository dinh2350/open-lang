# Choose Character Implementation Plan

**Goal:** The Member picks who teaches them on the Start screen, and it stays with their account.

**Architecture:** One list of characters in `shared`. The backend stores the choice on the User and passes it to the Agent in the learner brief. The frontend shows portraits, and loads the 3D model only in a Conversation.

**Spec:** docs/superpowers/specs/2026-12-29-choose-character-design.html

## Test Strategy

| Scenario                                        | Unit                           | Integration                  | E2E                         |
| ----------------------------------------------- | ------------------------------ | ---------------------------- | --------------------------- |
| Picking a character keeps it on reload          | `character-picker.spec` (T4)   | `choose-character.spec` (T2) | `voice-zz-avatar.spec` (T5) |
| The picked character teaches, in role plays too | `tutor-avatar.spec` (T4)       | `room-token.spec` (T2)       | `voice-zz-avatar.spec` (T5) |
| Voice and name follow the character             | `voice-of-character.spec` (T3) | `room-token.spec` (T2)       | — (no real voice in tests)  |
| Every character fits a phone                    | —                              | —                            | `layout.spec` (T5)          |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-29-choose-character pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-29-choose-character/`

## Quality Gates

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

## Review Focus

- Saving fails: the choice is still used for this lesson, and the Member is told.
- Bắt đầu right after picking, before the save ends: the new character teaches.
- Picks in quick succession: the last one is kept.
- An id the app no longer has, in the database: Maya.
- The brief cannot be built: the character's voice still fits its face.

## Tasks

- [x] 1. `shared/characters.ts`; `character` in the User and the learner brief; no `voice` in role plays.
- [x] 2. The `User.character` column, `PATCH /api/auth/me`, and `character` in the Room Token's brief.
- [x] 3. `voiceOfCharacter` and the tutor's name in the Agent.
- [x] 4. The picker on the Start screen and the chosen character in the Conversation.
- [x] 5. End-to-end scenarios.
