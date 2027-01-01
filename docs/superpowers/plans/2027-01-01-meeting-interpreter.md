# Meeting Interpreter Implementation Plan

**Goal:** A Vietnamese worker holds an in-person meeting with a foreign customer through the app, then reads Vietnamese minutes.

**Architecture:** The backend stores Meetings and issues two short-lived Gemini tokens. The browser streams the microphone to two Gemini 4 Live Translate sessions and saves the bilingual lines. A Gemini text model writes the minutes.

**Spec:** [2027-01-01-meeting-interpreter-design.html](../specs/2027-01-01-meeting-interpreter-design.html)

## Task 1: Contracts (`packages/shared/src/meetings.ts`)

- Languages, limits, `meetingLineSchema`, `minutesSchema`, `meetingDetailSchema`, the requests and `interpreterAccessSchema`.
- Test: `packages/shared/test/meetings.spec.ts`.

## Task 2: Backend (`apps/backend/src/meetings/`)

- Prisma `Meeting` and `MeetingLine`; migration `20270101000000_add_meetings`.
- `interpreter.ts` (tokens), `minutes-writer.ts` (minutes and answers), `meetings.service.ts`, `meetings.controller.ts`, `meetings.module.ts`.
- `MEETING_PROVIDER`, `MEETING_MODEL`, `MEETING_GOOGLE_API_KEY`.
- Routes under `/api/meetings`: list, create, get, delete, `POST :id/interpreter`, `PUT :id/lines`, `PATCH :id`, `POST :id/end`, `POST :id/minutes`, `PATCH :id/tasks/:taskId`, `POST :id/ask`.
- Tests: `meetings-api.spec.ts`, `minutes-writer.spec.ts`, `interpreter.spec.ts`, `env-schema.spec.ts`.

## Task 3: Interpreter in the browser (`apps/frontend/src/meetings/`)

- `transcript.ts` (pairs original and translation), `translation-session.ts` (one WebSocket), `pcm.ts`, `microphone.ts`, `speaker.ts`, `interpreter.ts`, `use-interpreter.ts`, `use-saved-lines.ts`.
- A test for each.

## Task 4: Pages

- `meetings-page.tsx` (list and new meeting), `meeting-page.tsx`, `meeting-room.tsx`, `meeting-notes.tsx`; navigation link `Phiên dịch`.
- Tests: `meetings-page.spec.tsx`, `meeting-room.spec.tsx`, `meeting-notes.spec.tsx`.

## Task 5: Proof

- `e2e/tests/meeting.spec.ts` with the fake interpreter; a real run in Chrome against Gemini.
- `.env.example`, `docs/deploy.md`, `README.md`.
- `pnpm check`, `pnpm sonar`, `pnpm test:e2e`.
