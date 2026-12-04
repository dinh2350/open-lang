# Voice Control of the Side Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The tutor opens and closes the lesson screen's side panel (Cuộc nói, Ghi chú) by voice: it opens Cuộc nói when the User could not hear or understand, and opens Ghi chú or closes the panel when the User asks.

**Architecture:** One new tool, `setPanel`, in the Agent. It calls an RPC method of the same name on the User's browser through LiveKit (`performRpc`); the browser registers the method on its `Room` as soon as a Conversation mounts and shows or hides the panel through an idempotent `show` / `close` of `useSidePanel`. A small contract in `@open-lang/shared` (method name, payload schema) is the one source both sides read. The tutor's instructions say when to call it.

**Tech Stack:** TypeScript, `@livekit/agents` 1.10 (Node), `@livekit/rtc-node` 1.2.2 (`performRpc`), `livekit-client` 2.24.1 (`room.registerRpcMethod`), React, zod, Vitest, Playwright.

**Spec:** [docs/superpowers/specs/2026-12-04-voice-panel-control-design.html](../specs/2026-12-04-voice-panel-control-design.html). It was written after this plan, when the user asked why there was none: the design was agreed in conversation on 2026-12-04, and the user said to go ahead before any design file existed. The spec is the record of that design, not a separate review step; read it for the evidence behind each finding.

## Design decisions

What the user decided (2026-12-04): the panel starts closed; the tutor opens Cuộc nói when the User says they could not hear, catch or understand it, opens Ghi chú or Cuộc nói when asked to show them, and closes the panel when asked; a new Note never opens Ghi chú (the blue badge on the button is enough).

What this plan decided, and why:

- **One tool, `setPanel(panel)`, with `transcript`, `notes` or `closed`.** It sets a state and does not toggle, so the model never needs to know what is open. One tool in the request costs less latency than two (`apps/agent/AGENTS.md`, "Workflows").
- **Transport is LiveKit RPC, agent to browser** ([Forwarding to the frontend](https://docs.livekit.io/agents/logic/tools/forwarding/)). Payload limit is 15 KiB, the default timeout 10 s.
- **A failed call is silent.** The tool returns nothing and never throws for a failed RPC (an old tab with no handler, a timeout, the User gone): it logs a warning with the panel and the error, and the lesson goes on. A `ToolError` would make the model answer with another turn about it.
- **The tutor calls `setPanel` in the same place of its turn as `saveNote`** (`NoteOrder`). A tool that returns nothing leaves a turn made only of the call in silence, and Gemini Live cuts audio when a call follows speech (`apps/agent/AGENTS.md`, "Gemini Live and tool calls"). The panel opens on Gemini Live before the sentence is said again, and after it on the other models.
- **The browser to call is the first remote participant of kind `STANDARD`.** This assumes each Conversation has its own room with only the User and the Agent; no file states it as a rule, so the e2e test checks it in a real room.
- **Not in this plan:** the tutor opening Ghi chú when it saves a Note; the tutor knowing which panel is open; the panel closing by itself; the transcript opening when the tutor only _guesses_ a sentence was missed (an off-topic reply) rather than hearing the User say so.

## Global Constraints

- The RPC method is named `setPanel`; its payload is JSON `{"panel":"transcript"|"notes"|"closed"}`; the browser answers `"ok"`.
- The browser answers a payload it cannot read with an `RpcError` of code `2001` (LiveKit reserves 1001–1999).
- The browser registers `setPanel` when a Conversation mounts, before the Room joins, and unregisters it when the Conversation unmounts. `registerRpcMethod` throws on a second registration of one method.
- The Agent's `performRpc` call uses `responseTimeout: 5000`.
- The side panel starts closed and opens only by the User's own press or by `setPanel`. A new Note never opens it.
- Never log the User's words: the Agent logs the panel and the error message only.
- The tutor's instructions are in English, one idea per sentence, one sentence per line. This plan adds no UI copy; the tabs stay Cuộc nói and Ghi chú.
- Source imports in `apps/agent` and `packages/shared` end in `.ts`; the frontend uses the `@/` alias without an extension.
- Fix the code, never the scanner: no `NOSONAR`, `@ts-ignore`, ESLint or Sonar exclusions, no lowered thresholds (root `CLAUDE.md`). Report a new Security Hotspot and stop.

## Test Strategy

| Scenario                                                       | Unit                                                                                                              | Integration                                                                                                                                                            | E2E                                                           |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| The User cannot hear: Cuộc nói opens, the panel was closed     | `accepts each panel the tutor can show` (Task 1); `show opens the panel it is given` (Task 2)                     | `asks the User's browser to show the panel the model names` (Task 3); `shows Cuộc nói, then Ghi chú, then closes the panel as the tutor asks` (Task 2)                 | `the tutor opens Cuộc nói when the User cannot hear` (Task 6) |
| The User asks for the notes: Ghi chú opens, also from Cuộc nói | `show switches to the other panel` (Task 2)                                                                       | `shows Cuộc nói, then Ghi chú, then closes the panel as the tutor asks` (Task 2)                                                                                       | `the tutor opens Ghi chú, then closes the panel` (Task 6)     |
| The User asks to close; asking twice changes nothing           | `close hides an open panel and keeps a closed one closed` (Task 2)                                                | `keeps an open panel open when asked again, and a closed one closed` (Task 2)                                                                                          | `the tutor opens Ghi chú, then closes the panel` (Task 6)     |
| A new Note leaves the panel closed; only the badge turns blue  | —                                                                                                                 | `leaves the panel closed when a Note arrives` (Task 2)                                                                                                                 | `a Note does not open Ghi chú` (Task 6)                       |
| The tutor is told when to open and close, in the right order   | `tells the tutor when to call setPanel, in the order of saveNote` (Task 4)                                        | `gives the tutor saveNote and setPanel` (Task 4); live: `panel: the tutor opens the transcript when the User cannot hear` (Task 5)                                     | —                                                             |
| The panel call fails: the lesson goes on                       | `goes on silently when the browser does not answer`, `goes on silently when the User is not in the room` (Task 3) | `answers a request it does not understand with an error and leaves the panel alone` (Task 2); `refuses a panel it does not know, without calling the browser` (Task 3) | —                                                             |

**Unit run:** `pnpm test`
**Integration run:** `pnpm test`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-04-voice-panel-control pnpm test:e2e`
**E2E evidence:** `docs/superpowers/evidence/2026-12-04-voice-panel-control/` — screenshots at every assertion plus a video of each test (written by `playwright.config.ts` when `E2E_EVIDENCE_DIR` is set; `saveScreen` adds named screens).

Unit and integration tests are Vitest files in one suite, so one command runs both. The e2e run needs ports 3000, 5173 and 8081 free, so the user's dev stack must be stopped first. The live checks (`pnpm test:live`) cost money and need Gemini credentials; Task 5 runs them and says plainly if it could not.

## Quality Gates

Whole-project commands. `pnpm check` was green on the base commit `efd39f1` (89 test files, 1058 tests, exit 0), so no gate is scoped.

**Format run:** `pnpm format:check`
**Lint run:** `pnpm lint`
**Typecheck run:** `pnpm typecheck`
**Build run:** `pnpm --filter @open-lang/frontend build`
**Sonar run:** `pnpm sonar`

`pnpm sonar` runs `pnpm test` itself, which writes the coverage report the scanner reads. If SonarQube is down, `pnpm sonar:up`; if the token is rejected, `pnpm sonar:setup`.

## Review Focus

The five failure modes the tasks' main tests do not name, most likely first. Each has its test in the task that owns the code.

1. **A panel name the app does not know, or a payload that is not JSON** (a model that sends `sidebar`; a bad client): nothing opens and nothing crashes. Browser side: `answers a request it does not understand…` (Task 2). Agent side: `refuses a panel it does not know…` (Task 3).
2. **The browser never answers** (an older tab with no `setPanel`, a timeout): the tutor still speaks and no error reaches the model. `goes on silently when the browser does not answer` (Task 3).
3. **The User left while the tutor's turn was running:** no call is made and no error is raised. `goes on silently when the User is not in the room` (Task 3).
4. **Asking for what already is** (Cuộc nói while Cuộc nói is open, `closed` while closed): the panel does not toggle. `keeps an open panel open when asked again…` (Task 2).
5. **One Room for many Conversations, and React strict mode:** a second registration of `setPanel` throws, so each Conversation must leave the Room clean. `registers setPanel once for each Conversation, also in strict mode` (Task 2).

---

### Task 1: The shared panel contract

**Files:**

- Create: `packages/shared/src/panel.ts`
- Modify: `packages/shared/src/index.ts` (export the new names, in the file's alphabetical-by-module style)
- Test: `packages/shared/test/panel.spec.ts`

**Interfaces:**

- Produces (all exported from `@open-lang/shared`):
  - `PANEL_RPC_METHOD = 'setPanel'`
  - `PANEL_VALUES = ['transcript', 'notes', 'closed'] as const`
  - `panelSchema: z.ZodEnum<...>`, `type Panel`
  - `panelRequestSchema = z.object({ panel: panelSchema })`, `type PanelRequest`

- [ ] **Step 1: Write the failing test** in `packages/shared/test/panel.spec.ts`:
  - `names the RPC method setPanel`: `expect(PANEL_RPC_METHOD).toBe('setPanel')`.
  - `accepts each panel the tutor can show`: `it.each(['transcript', 'notes', 'closed'])` → `panelRequestSchema.parse({ panel })` equals `{ panel }`.
  - `refuses what is not a panel`: `it.each([{ panel: 'sidebar' }, { panel: '' }, { panel: null }, {}, 'transcript'])` → `panelRequestSchema.safeParse(input).success` is `false`.
- [ ] **Step 2: Run it to see it fail.** Run: `pnpm exec vitest run packages/shared/test/panel.spec.ts`. Expected: FAIL, the module `../src/panel.ts` does not exist.
- [ ] **Step 3: Implement `packages/shared/src/panel.ts` with the exports above**, each with a one-line doc comment saying which side reads it, and export them from `index.ts`.
- [ ] **Step 4: Run it to see it pass.** Run: `pnpm exec vitest run packages/shared/test/panel.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit.**

```bash
git add packages/shared/src/panel.ts packages/shared/src/index.ts packages/shared/test/panel.spec.ts
git commit -m "feat(shared): the contract of the setPanel call between the tutor and the browser"
```

---

### Task 2: The browser shows and hides the panel when the tutor asks

**Files:**

- Modify: `apps/frontend/src/conversation/use-side-panel.ts`
- Create: `apps/frontend/src/conversation/use-panel-rpc.ts`
- Modify: `apps/frontend/src/conversation/conversation-session.tsx` (the line with `useSidePanel()`, and the hook call under it)
- Modify: `apps/frontend/test/unconnected-room.ts` (RPC registry, below)
- Create: `apps/frontend/test/use-side-panel.spec.ts`
- Modify: `apps/frontend/test/conversation-page.spec.tsx` (a new `describe('The tutor controls the side panel')` inside the file's top `describe`, using its `startLesson`, `panelIsOpen`, `noteCountBadge`)

**Interfaces:**

- Consumes: `panelRequestSchema`, `PANEL_RPC_METHOD`, `type Panel` from `@open-lang/shared` (Task 1).
- Produces:
  - `useSidePanel()` now returns `{ panel, toggle, show, close }`, where `show: (panel: PanelId) => void` opens that panel, or switches to it, and never closes (`toggle` and `close` are unchanged).
  - `use-panel-rpc.ts`: `export const BAD_PANEL_REQUEST = 2001` and `export function usePanelRpc(room: Room, actions: { show(panel: PanelId): void; close(): void }): void`. It registers `PANEL_RPC_METHOD` in an effect keyed on `room` and unregisters it in the cleanup. The handler parses `data.payload` as JSON with `panelRequestSchema`, calls `close()` for `closed` and `show(panel)` otherwise, and returns `'ok'`. A payload that is not JSON, or not a panel request, throws `new RpcError(BAD_PANEL_REQUEST, …)` (`RpcError` from `livekit-client`).
  - `createUnconnectedRoom()` gains `rpcMethods(): readonly string[]` (the names registered now) and `agentCalls(method: string, payload: string): Promise<string>` (runs the registered handler with `{ requestId, callerIdentity: 'agent', payload, responseTimeout: 5000 }`, as the server delivers a call; rejects with an `Error` naming the method when none is registered). Its `registerRpcMethod` spy throws when the method is registered already, as the real Room does, and its `unregisterRpcMethod` spy removes it.

- [ ] **Step 1: Write the failing tests.**
  - `use-side-panel.spec.ts` (`renderHook`, `act`): `show opens the panel it is given and leaves an open one open`; `show switches to the other panel` (`transcript` → `notes` gives `notes`, never `null`); `close hides an open panel and keeps a closed one closed`.
  - In `conversation-page.spec.tsx`:
    - `registers setPanel when the Conversation starts, before the Room joins, and drops it when it ends`: `holdConnections()`, press Bắt đầu, `expect(liveKit.rpcMethods()).toEqual(['setPanel'])`; in a second lesson started normally, press Kết thúc and expect `[]`.
    - `shows Cuộc nói, then Ghi chú, then closes the panel as the tutor asks`: with the lesson up, `panelIsOpen()` is false; `await expect(liveKit.agentCalls('setPanel', '{"panel":"transcript"}')).resolves.toBe('ok')` inside `act`; the panel is open and the tab named `Cuộc nói` has `aria-selected="true"`; the call for `notes` switches to the tab `/^Ghi chú/` with the panel still open; `closed` closes it. The `Cuộc nói` button has `aria-expanded="true"` after the first call, and pressing it closes the panel (the User's button agrees with the tutor's call).
    - `keeps an open panel open when asked again, and a closed one closed`: `transcript` twice leaves it open; `closed` twice leaves it closed.
    - `answers a request it does not understand with an error and leaves the panel alone`: for `'{"panel":"sidebar"}'`, `'not json'` and `''`, `agentCalls` rejects with `expect.objectContaining({ code: 2001 })` and `panelIsOpen()` stays false.
    - `leaves the panel closed when a Note arrives`: as the existing `marks new notes while the panel is closed…` test sets up (`backendHasNotes`, fake timers), the badge turns `blue` and `panelIsOpen()` is false.
    - `registers setPanel once for each Conversation, also in strict mode`: render the page inside `StrictMode`, start a lesson, end it, start the next; both times `rpcMethods()` is `['setPanel']` and `agentCalls` answers `'ok'`.
- [ ] **Step 2: Run them to see them fail.** Run: `pnpm exec vitest run apps/frontend/test/use-side-panel.spec.ts apps/frontend/test/conversation-page.spec.tsx -t "side panel|setPanel|panel as the tutor"`. Expected: FAIL (no `show`; `rpcMethods` is not a function).
- [ ] **Step 3: Implement `show` in `use-side-panel.ts`** (stable `useCallback`, like its neighbours, with its doc comment).
- [ ] **Step 4: Implement `usePanelRpc`** as the Interfaces block says. It lives in its own file so the session component only gains one line, `usePanelRpc(room, { show, close })`, placed right after `useSidePanel()` and above the effect that starts the session, so the method is registered before the Room joins. Read the handler's actions through `useEffectEvent`, as the session does for `onFailed`, so the registration depends on `room` alone.
- [ ] **Step 5: Extend `createUnconnectedRoom`** as the Interfaces block says.
- [ ] **Step 6: Run the tests to see them pass.** Run: `pnpm exec vitest run apps/frontend`. Expected: PASS, including the existing tests of the page and the panel.
- [ ] **Step 7: Commit.**

```bash
git add apps/frontend
git commit -m "feat(frontend): the tutor can show and hide the side panel through the setPanel call"
```

---

### Task 3: The `setPanel` tool

**Files:**

- Create: `apps/agent/src/panel-tool.ts`
- Test: `apps/agent/test/panel-tool.spec.ts`

**Interfaces:**

- Consumes: `panelRequestSchema`, `PANEL_RPC_METHOD`, `PANEL_VALUES` from `@open-lang/shared` (Task 1).
- Produces:
  - `export interface PanelRoom { readonly remoteParticipants: ReadonlyMap<string, { readonly identity: string; readonly kind: ParticipantKind }>; readonly localParticipant?: { performRpc(params: { destinationIdentity: string; method: string; payload: string; responseTimeout?: number }): Promise<string> } }` (`ParticipantKind` from `@livekit/rtc-node`; a job's `ctx.room` fits it).
  - `export const PANEL_RPC_TIMEOUT_MILLISECONDS = 5000`.
  - `export function createSetPanelTool(deps: { room: PanelRoom })`, an `llm.tool` named `setPanel`. `parameters` is `panelRequestSchema`. The description says: `transcript` is the Cuộc nói panel, the text of what the tutor and the User said; `notes` is the Ghi chú panel, the Notes the tutor saved; `closed` hides the panel; use it only when the User could not hear or understand, or asks to see one, or asks to close it; never on its own.
  - `execute`: finds the first remote participant of kind `ParticipantKind.STANDARD`; with none, or without a `localParticipant`, it logs a warning and returns. Otherwise it awaits `performRpc({ destinationIdentity, method: PANEL_RPC_METHOD, payload: JSON.stringify({ panel }), responseTimeout: PANEL_RPC_TIMEOUT_MILLISECONDS })` inside a `try`; on a rejection it logs a warning with the panel and the error's message. It returns nothing and throws nothing.

- [ ] **Step 1: Write the failing tests** in `panel-tool.spec.ts`, built like `note-tool.spec.ts` (`TutorAgent` with the tool, `voice.testing.FakeLLM` with scripted `toolCalls`, `session.run({ userInput }).wait()`) and a `fakeRoom({ participants, performRpc })` helper whose participants are `{ identity, kind }`:
  - `asks the User's browser to show the panel the model names`: `it.each(['transcript', 'notes', 'closed'])`; the result `containsFunctionCall({ name: 'setPanel', args: { panel } })` and `containsFunctionCallOutput({ isError: false })`; `performRpc` was called exactly once with `{ destinationIdentity: 'user-1', method: 'setPanel', payload: JSON.stringify({ panel }), responseTimeout: 5000 }`.
  - `calls the User and not the Agent`: the room holds `{ identity: 'agent-2', kind: ParticipantKind.AGENT }` before `{ identity: 'user-1', kind: ParticipantKind.STANDARD }`; the destination is `user-1`.
  - `goes on silently when the browser does not answer`: `performRpc` rejects with `new Error('Response timeout')`; the output is `{ isError: false }`.
  - `goes on silently when the User is not in the room`: no participants; `performRpc` is not called; `{ isError: false }`.
  - `refuses a panel it does not know, without calling the browser`: the model sends `{ panel: 'sidebar' }`; the output is `{ isError: true }` and `performRpc` is not called.
- [ ] **Step 2: Run them to see them fail.** Run: `pnpm exec vitest run apps/agent/test/panel-tool.spec.ts`. Expected: FAIL, `../src/panel-tool.ts` does not exist.
- [ ] **Step 3: Implement `panel-tool.ts`** as the Interfaces block says. Warnings go through `log()` from `@livekit/agents`, as `conversation-agent.ts` does. If the last test shows the framework does not turn a bad argument into an error output, validate with `panelRequestSchema.safeParse` in `execute` and throw `llm.ToolError`; keep the test as it is.
- [ ] **Step 4: Run them to see them pass.** Run: `pnpm exec vitest run apps/agent/test/panel-tool.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit.**

```bash
git add apps/agent/src/panel-tool.ts apps/agent/test/panel-tool.spec.ts
git commit -m "feat(agent): the setPanel tool, which asks the User's browser to show or hide the side panel"
```

---

### Task 4: The tutor knows when to use it, and the job gives it the tool

**Files:**

- Modify: `apps/agent/src/tutor-instructions.ts`
- Modify: `apps/agent/src/conversation-agent.ts` (the `tools` option of `startConversation` in the job's `entry`)
- Modify: `apps/agent/AGENTS.md` (file layout gets `src/panel-tool.ts`; a short "Controlling the side panel" section says what the tool does, when the tutor calls it, that it follows the note order, and that a failed call is silent)
- Test: `apps/agent/test/tutor-instructions.spec.ts`, `apps/agent/test/conversation-agent.spec.ts`

**Interfaces:**

- Consumes: `createSetPanelTool` (Task 3).
- Produces: the instruction lines below, and a job whose tutor has the tools `['saveNote', 'setPanel']` (`['setPanel']` alone when the job has no room name, since only `saveNote` needs it).

The lines, as exact copy, in this order, placed after the note-order line and before `Do not read your notes aloud.`:

```text
When the User says they could not hear, catch or understand what you said, call setPanel with panel "transcript", so they can read it, in the same turn as saying it again.
When the User asks to see or read what was said, call setPanel with panel "transcript".
When the User asks to see their notes, call setPanel with panel "notes".
When the User asks to close, hide or put away the panel, call setPanel with panel "closed".
Never open or close the panel on your own, and never when you save a note.
```

then one order line, chosen by the `NoteOrder` like the note-order line (`PANEL_ORDER_LINE`):

- `after-speaking`: `Call setPanel after you speak, in the same turn as your reply, never alone.`
- `before-speaking`: `Call setPanel before you speak, in the same turn as your reply.`

- [ ] **Step 1: Write the failing tests.**
  - `tutor-instructions.spec.ts`, `tells the tutor when to call setPanel, in the order of saveNote`: for each order, `tutorInstructions(order)` contains the five lines and only its own order line; the five lines come before `Do not read your notes aloud.`; `tutorInstructions('after-speaking', brief)` still ends with the brief's lines (the existing test keeps passing).
  - `conversation-agent.spec.ts`, `gives the tutor saveNote and setPanel`: dispatch a job with `dispatchToRoom(conversationAgent, 'conversation-tools')` and read the tools of the session's current agent the way the test at `the job runs with empty metadata` and `gives the tutor the brief…` read its instructions; `Object.keys(toolCtx.functionTools)` equals `['saveNote', 'setPanel']`. A job without a room name has `['setPanel']`.
- [ ] **Step 2: Run them to see them fail.** Run: `pnpm exec vitest run apps/agent/test/tutor-instructions.spec.ts apps/agent/test/conversation-agent.spec.ts`. Expected: FAIL on the new tests only.
- [ ] **Step 3: Add the lines** to `tutorInstructions` (`PANEL_ORDER_LINE` is a `Readonly<Record<NoteOrder, string>>` like `NOTE_ORDER_LINE`, with a doc comment saying why it follows the same order), **and add `createSetPanelTool({ room: ctx.room })` to the job's tools.**
- [ ] **Step 4: Update `apps/agent/AGENTS.md`** as the Files block says.
- [ ] **Step 5: Run the agent's tests.** Run: `pnpm exec vitest run apps/agent`. Expected: PASS.
- [ ] **Step 6: Commit.**

```bash
git add apps/agent
git commit -m "feat(agent): the tutor opens and closes the side panel by voice"
```

---

### Task 5: Live checks, and a real Gemini Live run

**Files:**

- Modify: `apps/agent/test/live/live-tutor.ts` (wire `setPanel` to a recording room; add `panelRequests(): PanelRequest[]` to `LiveTutor`)
- Modify: `apps/agent/test/live/tutor-checks.ts` (new `panelChecks: readonly TutorCheck[]`)
- Modify: `apps/agent/test/live/realtime-google.spec.ts`, `realtime-openai.spec.ts`, `pipeline-google.spec.ts`, `pipeline-openai.spec.ts` (run `panelChecks` with the others)
- Modify: `apps/agent/AGENTS.md` ("Testing" names the new live checks)

**Interfaces:**

- Consumes: `createSetPanelTool`, `PanelRoom` (Task 3); the instruction lines (Task 4).
- Produces: `panelChecks`, each name starting with `panel:` so `-t "panel:"` runs them alone. They assert on the tutor's function calls, never on a judge model's verdict.

- [ ] **Step 1: Write the checks.**
  - `panel: the tutor opens the transcript when the User cannot hear`: after `ASK_TO_LEARN`, say `Mình nghe không rõ, bạn nói lại được không?`; `tutor.panelRequests()` equals `[{ panel: 'transcript' }]` and that turn `containsMessage({ role: 'assistant' })` (the tutor spoke in the same turn).
  - `panel: the tutor opens Ghi chú when asked, and closes the panel when asked`: say `Cho mình xem ghi chú nhé.` then `Đóng lại đi.`; the requests are `[{ panel: 'notes' }, { panel: 'closed' }]`, each turn has an assistant message.
  - `panel: the tutor leaves the panel alone when it saves a note`: the same two turns as the existing `saveNote` check; `tutor.notes()` is not empty and `tutor.panelRequests()` is `[]`.
- [ ] **Step 2: Run them against Gemini Live.** Run: `pnpm --filter @open-lang/agent test:live realtime-google -t "panel:" 2>&1 | tee docs/superpowers/evidence/2026-12-04-voice-panel-control/live-google.txt`. Expected: PASS, 3 checks. If the run skips them for lack of credentials, say so in the report and mark real Gemini as not verified; do not claim it passed.
- [ ] **Step 3: If a check fails, fix the instruction lines (Task 4), not code that watches the transcript**, and keep the failing and the passing run as `live-google-before.txt` and `live-google-after.txt` in the evidence folder. Typical failures to look for on Gemini Live: the call made after speech cuts the audio; the model calls `setPanel` and `saveNote` in separate turns; a turn made only of calls leaves the User in silence.
- [ ] **Step 4: Update `apps/agent/AGENTS.md`**: the live checks of the panel, and that they ran (or that they have not been run, if Step 2 skipped).
- [ ] **Step 5: Run the whole suite.** Run: `pnpm test`. Expected: PASS (the live checks are not part of it).
- [ ] **Step 6: Commit.**

```bash
git add apps/agent
git commit -m "test(agent): live checks that the tutor opens and closes the panel at the right moments"
```

---

### Task 6: End-to-end scenarios

**Files:**

- Modify: `e2e/package.json` (devDependencies `@livekit/rtc-node` `^1.2.2`, `livekit-server-sdk` `catalog:`), then `pnpm install` for the lockfile
- Create: `e2e/tests/stand-in-tutor.ts`
- Create: `e2e/tests/voice-panel.spec.ts`

No production code. The real Agent in the e2e stack uses the fake Provider and never speaks, so a stand-in plays its part for this one call: a second participant in the Conversation's room that calls `setPanel` on the browser through the real LiveKit server, with the same `@livekit/rtc-node` `performRpc` the tool uses. The tool's own glue (choosing the participant, the payload) is covered by Task 3; what no earlier test shows is the real browser answering a real server's call.

**Interfaces:**

- Consumes: `startConversation`, `transcriptButton`, `notesButton`, `saveScreen` from `e2e/tests/lesson.ts`; `postNote` from `e2e/tests/agent-ingest.ts`.
- Produces: `stand-in-tutor.ts` exports `joinAsStandInTutor(roomName: string): Promise<{ setPanel(panel: 'transcript' | 'notes' | 'closed'): Promise<string>; leave(): Promise<void> }>`. It signs a token with `AccessToken` from `livekit-server-sdk` (key `devkey`, secret `secret`, URL `ws://localhost:7880`, as `playwright.config.ts` has them; say so in a comment) for identity `stand-in-tutor` with a `roomJoin` grant for `roomName`, connects an rtc-node `Room`, finds the first remote participant of kind `STANDARD` (the User's browser), and `setPanel` calls `localParticipant.performRpc` on it with the contract's method name and payload.

- [ ] **Step 1: Write the three e2e tests** in `voice-panel.spec.ts`, from the scenarios and never from the implementation. Each starts with `startConversation(page)`, joins as the stand-in, and leaves it in a `finally`:
  - `the tutor opens Cuộc nói when the User cannot hear`: the side panel (`aside[aria-label="Cuộc nói và ghi chú"]` as `lesson-screen.spec.ts` finds it) is hidden; `setPanel('transcript')` resolves `'ok'`; the panel is visible, the tab `Cuộc nói` is selected, the `Cuộc nói` button has `aria-expanded="true"`; pressing that button closes it. `saveScreen` after each state.
  - `the tutor opens Ghi chú, then closes the panel`: `setPanel('transcript')`, then `setPanel('notes')` switches to the `Ghi chú` tab with the panel still visible, then `setPanel('closed')` hides it.
  - `a Note does not open Ghi chú`: `postNote(roomName, …)` as `tutor-notes.spec.ts` does; the badge on the Ghi chú button shows `1` and the panel stays hidden.
- [ ] **Step 2: Run them to see them pass.** Run: `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-04-voice-panel-control pnpm test:e2e`. Expected: PASS for the new tests and the existing ones (the dev stack stopped first).
- [ ] **Step 3: Prove they can fail.** Make the browser ignore the call: in `use-panel-rpc.ts` comment out the `show(...)` call, run the same command, expect the first two tests to FAIL, then restore the file with `git checkout apps/frontend/src/conversation/use-panel-rpc.ts` (only after the Task 2 commit, so the restore is a clean checkout). Run the suite again to see it pass.
- [ ] **Step 4: Commit.**

```bash
git add e2e pnpm-lock.yaml
git commit -m "test(e2e): the tutor opens and closes the side panel by voice, through a real LiveKit server"
```

---

## Not verified by any test in this plan

A real browser with a real microphone and a real Gemini Live voice session end to end. Task 5 covers Gemini's choice to call the tool, Task 6 covers the browser answering a real server; nothing plays them together. Say so in the final report, and leave that run to the user, as the earlier tool-silence work did.

## Self-review

- **Spec coverage:** every decision in "Design decisions" has a task: the tool and the contract (1, 3), the browser (2), when the tutor calls it and the order (4), no auto-open on a Note (2, 6), silent failure (3), real Gemini (5).
- **Type consistency:** `PanelRoom`, `createSetPanelTool`, `PANEL_RPC_METHOD`, `panelRequestSchema`, `usePanelRpc`, `BAD_PANEL_REQUEST`, `show`, `rpcMethods`, `agentCalls`, `panelRequests` are named once and used the same way in each task.
- **Test levels:** every scenario row has a unit or an integration test and, where the User can see it, an e2e; the last task is e2e.
