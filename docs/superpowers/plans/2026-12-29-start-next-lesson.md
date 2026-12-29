# Start button follows the path

**Goal:** Bắt đầu starts the next lesson of the office path. Talking without a
lesson becomes a button of its own, Nói chuyện tự do.

**Why:** Bắt đầu gave a lesson of the path only when one had been opened first,
so a new learner who pressed it left the path without knowing.

**Spec:** this file; a small change. The human approved the proposal in the
conversation on 2026-12-29.

## Decisions

- Bắt đầu starts the lesson that was opened, else the next one of the path. Its
  name shows above the button.
- Until it is known which lesson that is, Bắt đầu cannot be pressed: it would
  start another kind of Conversation than the one about to show. Nói chuyện tự
  do can always be pressed.
- When the history cannot be loaded, or all lessons are done, there is no next
  lesson: Bắt đầu then talks freely, as before, and there is no second button.
- Rejected: starting the next lesson from its link alone (one more button to
  choose from, and Bắt đầu still leaves the path).

## Tasks

- [x] Tests first: which lesson Bắt đầu starts, the free talk, the wait.
- [x] Start panel, Conversation page, the two lesson hooks.
- [x] End-to-end: Bắt đầu gives the next lesson; one phone screen still.
- [x] Checks, Sonar and end-to-end tests.
