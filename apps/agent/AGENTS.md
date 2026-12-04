# AGENTS.md

This is the Agent of open-lang: a LiveKit Agents (Node.js) voice agent. It follows LiveKit's [Node.js starter](https://github.com/livekit-examples/agent-starter-node), adapted to this monorepo. The root `CLAUDE.md` still applies: its quality gates and workflow come first.

## Tooling

This package uses `pnpm` workspaces. Run `pnpm check` from the repository root before calling a change done.

## LiveKit documentation

Always read the latest LiveKit documentation before using a LiveKit API. Training data goes stale.

- The `livekit-docs` MCP server in `.mcp.json` searches LiveKit's docs, code and changelog. Prefer `get_docs_overview` and `get_pages` to browsing by search, and `docs_search` before `code_search`.
- Without the MCP server, use the LiveKit CLI: `lk docs` (macOS: `brew install livekit-cli`).
- The Context7 library `/websites/livekit_io_agents` also holds the Agents docs.

## File layout

- `src/main.ts`: the process entrypoint. It validates the environment and hands over to the `@livekit/agents` CLI (`cli.runApp`).
- `src/conversation-agent.ts`: the job module. The CLI loads it in each job process; its default export is the `defineAgent` entry that runs one Conversation in one `AgentSession`. It reads the job's metadata for the learner brief only (`parseLearnerBrief` from `@open-lang/shared`) and gives it to the tutor; metadata that is missing, invalid or without items is no brief, and the Conversation is then the same lesson as ever. The job ends as soon as its session closes (when the User leaves, for example); its shutdown callback then waits for the transcript and the Notes still being sent, then posts the end marker, which tells the backend the Report may be written. Text the User types is handled as the SDK does by default.
- `src/tutor-instructions.ts`: `tutorInstructions(order, brief?)`, the tutor's instructions with `saveNote` called after it speaks or before it (see "Gemini Live and tool calls"), then the lines of the learner brief when there is one, its opening line and the instruction to say it.
- `src/learner-brief.ts`: `learnerBriefInstructions(brief)`, the lines that tell the tutor what the User has already studied (see "Learner brief").
- `src/agent.ts`: the `TutorAgent` class, an English tutor that explains in Vietnamese, with the tools it is given, the note order it is given and the learner brief it is given.
- `src/note-tool.ts`: `createSaveNoteTool`, the `saveNote` tool, which validates a Note and sends it to the backend.
- `src/panel-tool.ts`: `createSetPanelTool`, the `setPanel` tool, which asks the User's browser to show the transcript or the Notes, or to close the side panel (see "Controlling the side panel").
- `src/transcript-recorder.ts`: `recordTranscript`, which sends each user and assistant message to the backend, in order, timed by the speaking intervals of LiveKit's state events.
- `src/backend-client.ts`: `createBackendClient`, which posts turns, Notes and the end marker to the backend with `AGENT_API_KEY`, retries, and never rejects; `trackPendingSends`, which lets the job wait for the sends it started.
- `src/config/`: the validated environment, the models and the `AgentSession` options.
- `test/`: unit and integration tests. `test/live/` needs real Provider keys and runs with `pnpm test:live`.

## Notes and missed sentences

While it teaches, the tutor writes down what the User should review, with the `saveNote` tool (`src/note-tool.ts`): a `phrase`, a `word`, a `correction` (the User's wrong sentence and its fix) or a `missed` sentence. The tool checks the Note with the shared schema and sends it to the backend under the Conversation's room. An invalid Note goes back to the model as an error, and a backend that is down only costs the Note. The Conversation always starts with `OPENING_LINE` (`Chào bạn! Hôm nay bạn muốn học gì?`), which `startConversation` tells the model to say word for word.

There is no "Chưa nghe kịp" button and no Scenario: the tutor finds a missed sentence from the talk itself, as its instructions say (`src/tutor-instructions.ts`). When the User's reply is off-topic or does not answer, or the User says they could not hear or catch the sentence, the tutor says it again in English, simpler and slower, and saves a `missed` Note holding that sentence and its Vietnamese meaning. When the User only asks it to repeat or to speak slower, it says it again, slower, and that is not a missed sentence: it saves no Note for it. The OpenAI realtime model's speech speed is fixed at 1 in `src/config/session-options.ts` and Gemini has no speed setting: the User asks for slower speech by voice. To change when a sentence counts as missed, change the instructions and their live checks, not code that watches the transcript.

**Gemini Live and tool calls.** Gemini Live (Realtime mode with Google, on the Gemini API) needs two settings, found by watching a real lesson: its tools are declared `NON_BLOCKING` (`src/config/session-options.ts`) and the tutor calls `saveNote` before it speaks (`noteOrderOf`, `src/tutor-instructions.ts`). The Node.js plugin leaves tools `BLOCKING`, unlike the Python one. A blocking call makes Gemini stop its turn and start a new one by itself once the result is in; the SDK takes that for the User speaking and cuts the tutor off, and the plugin closes the microphone while a call is unanswered, so the lesson went silent after the first note. Even `NON_BLOCKING`, the plugin ends the tutor's turn at the call and takes the end of that same turn for a new turn: a call made after the tutor has spoken cuts off its audio, which Gemini generates in a fraction of a second but which plays for seconds (the saved transcript showed only the first words of such a reply, `Chính xác! Từ`). A call made first has no audio to cut. Every other model speaks first and calls after (`after-speaking`), which is why the order depends on the model. The `saveNote` tool also drops a `said` that is not on a correction, which Gemini often sends and which would otherwise refuse the note and trigger another reply.

The tutor saves the other kinds by itself too. It saves a `correction` when it corrects the User (what the User said, the better sentence, the reason in Vietnamese), a `phrase` when the User has practised an English model sentence it taught (the sentence and its Vietnamese meaning), and a `word` when it teaches a new useful word or expression (the word and its Vietnamese meaning). It never saves the same thing twice, and the Notes stay few: only what is worth keeping, a few per topic.

## Controlling the side panel

The lesson screen has a side panel with two tabs, Cuộc nói (the transcript) and Ghi chú (the Notes), closed by default. The tutor opens and closes it by voice with the `setPanel` tool (`src/panel-tool.ts`). Its one argument, `panel`, is `transcript`, `notes` or `closed`, from `@open-lang/shared` (`panelRequestSchema`). It sets the panel and never toggles it, so asking for what is already shown changes nothing. The tool finds the User's participant in the room (the first remote participant of kind `STANDARD`) and calls the RPC method `setPanel` on it with `performRpc` (`responseTimeout` 5 s for the answer, and by default up to 7 s before that for the browser to acknowledge the call); the lesson screen registers that method when a Conversation starts (`apps/frontend/src/conversation/use-panel-rpc.ts`) and answers `ok`, or an error with code 2001 when it cannot read the request.

The tutor calls it when the User says they could not hear, catch or understand it (`transcript`, in the same turn as saying the sentence again), asks to see what was said (`transcript`) or their notes (`notes`), or asks to close the panel (`closed`). It never opens or closes the panel on its own, and a new Note never opens Ghi chú: the badge on the Ghi chú button is enough. These rules are in the instructions (`src/tutor-instructions.ts`); to change them, change the lines and their live checks (`panelChecks` in `test/live/tutor-checks.ts`), not code that watches the transcript.

**What Gemini Live does with it** (measured against the real model on 2026-12-04, evidence in the git-ignored `docs/superpowers/evidence/2026-12-04-voice-panel-control/`). The tutor calls `setPanel` first and then speaks, as intended, and its reply is not cut off. But the plugin ends the turn at the call, so the reply is a speech of its own that comes after `session.run(...)` has returned: a test that reads only the result of a turn sees the call and no message, and the next typed turn starts over the reply. `LiveTutor.say` (`test/live/live-tutor.ts`) therefore waits for the reply that follows a call, and the panel checks tell that the tutor spoke by counting its messages (`assistantMessages`). Whether the model makes the call is its own choice, and it does not every time. Single tries, no retries. When the User says they could not hear ("Mình nghe không rõ."), the tutor opened the transcript in about seven tries of ten (23 of 33 over several runs) while the instructions said "never open or close the panel on your own, and never when you save a note": that last clause contradicted the rule that saves a `missed` Note and opens the transcript in the same turn, which a reviewer pointed out. With it reworded to "Saving a note is not a reason to open the panel", the transcript opened in 12 of 12 tries. Asking for the notes and then asking to close the panel went all the way in 6 of 12 tries (the call was missing for the notes in 3 and for the closing in 3 more), about as before the rewording (8 of 12); this is the weakest part and has not been improved. Earlier wording experiments did not help: moving the can't-hear line next to the rules for a missed sentence made it worse (2 of 12: the tutor then took "nghe không rõ, bạn nói lại" for a plain request to repeat), and wording it as "always" did not move it beyond the noise. Now and then the model also calls `setPanel` twice in a row and says the sentence twice: harmless for the panel, which is set and never toggled, but audible. This is not fixed. Because of all this, the two panel checks of what the tutor chooses to call get three fresh tutors each (`attempts`, `runCheck`): they pass when one passes, so they fail when the tutor can no longer do it, not when it does not do it every time. A pass therefore does not show that the rate held (a tutor that calls the tool 3 times in 10 still passes about two runs in three): the figures above are the guard, so measure again after a change to the instructions. The check that it leaves the panel alone when asked to save a note gets one try.

A call that fails is silent. When the User is not in the room, or the browser does not answer (a tab from before the tool existed, a timeout), `setPanel` logs a warning with the panel and the error, returns nothing and throws nothing: an error would make the model answer with another turn about it, and the lesson goes on without the panel moving. Like `saveNote`, it returns nothing, so the tutor calls it in the same turn as its reply, and in the same place of the turn as `saveNote` (`PANEL_ORDER_LINE`): on Gemini Live before it speaks, on the other models after, for the reasons in "Gemini Live and tool calls".

## Learner brief

When the User has learner items, the Conversation is dispatched with a learner brief in the job's metadata: what the User keeps from their Notes, as items with their English, their Vietnamese meaning and a status, `learning` or `mastered`. The backend builds it, `@open-lang/shared` holds its schema, and the job parses it with `parseLearnerBrief`. `learnerBriefInstructions` (`src/learner-brief.ts`) turns it into the last lines of the tutor's instructions: the list, one item per line, then the rules. The rules tell the tutor not to read the list aloud, not to teach a `mastered` item as new (to confirm it briefly and move on when the User brings it up), to review a `learning` item briefly when it fits but never teach it from scratch, to prefer something the User has not studied yet, and to save no note for an item in the list unless it taught it again. The text of an item comes from the User's Notes, so each item stays on one line and cannot become a line of instructions. Without a brief, or with a brief without items, there are no such lines, and the tutor is the one it was before the brief existed.

The brief changes the tutor only through its instructions: no code watches the transcript or the Notes against the list. To change what the tutor does with the brief, change the lines and their checks (`learnerBriefChecks` in `test/live/tutor-checks.ts`), not code around them. The job logs only how many items the brief has, never the items.

The live checks of the brief (the tutor does not teach a mastered item as new, and does not read the list aloud) have been written but not yet run against a real Provider, so do not take them as proven. This sentence goes when they have run.

Open question for the human: the rule "Do not save a note for an item in the list unless you taught it again" could also keep the tutor from saving a `correction` note when the User gets a listed item wrong, and that correction is worth keeping. The backend now counts a `correction` Note that matches a tracked item as a miss by itself, so the profile no longer depends on the tutor saving or not saving it. The rule is unchanged; no check covers this case yet.

## LiveKit Inference is never used

LiveKit's docs and starter use `inference.STT`, `inference.TTS` and `inference.LLM`. This repo does not use LiveKit Inference at all, and `test/no-livekit-inference.spec.ts` enforces it. When a docs example uses `inference.*`, replace it with the Provider plugins wired in `src/config/session-options.ts`.

## Testing

Test the Agent through an `AgentSession` and `session.run(...)`, as LiveKit's [testing docs](https://docs.livekit.io/testing/unit-tests/) describe, with the fake Provider and the test doubles in `test/`. Do not assert on private state.

When you change the Agent's instructions, tools or workflow, write the test for the wanted behavior first, then change the Agent until it passes.

`test/live/` holds the live checks of the tutor's behavior: it opens in Vietnamese, teaches an English sentence and saves a `phrase` Note, speaks slower when asked, saves a `missed` Note after an off-topic reply, and, started with a learner brief, does not teach a mastered item as new nor read the list aloud (`liveTutor(target)` returns a function that starts the tutor with the brief a check gives). The panel checks (`panelChecks`; `-t "panel:"` runs them alone) record the `setPanel` calls in a room of their own and check that the tutor opens the transcript when the User cannot hear, opens Ghi chú and closes the panel when asked, and leaves the panel alone when asked to save a note; they have been run against Gemini Live only, not OpenAI. They talk to a real Provider, so `pnpm test:live` runs them, never `pnpm test`. They judge what the tutor does, not its exact words, and the fake backend in `test/fake-backend.ts` receives its Notes.

LiveKit simulations run the tutor's scenarios in `scenarios.yaml` against the Agent with `lk agent simulate text --scenarios apps/agent/scenarios.yaml` (needs the `lk` CLI 2.19.0 or later, LiveKit Cloud credentials and a real Provider). The Agent runs without job metadata (it then has no learner brief), so the simulator can dispatch it as it is. Read the [simulations documentation](https://docs.livekit.io/testing/simulations/) before editing the scenarios.

## Workflows

Voice agents are sensitive to latency. Keep irrelevant context and tools out of each LLM request. For a multi-phase conversation, use handoffs between Agents instead of one long instruction prompt. See the [workflows documentation](https://docs.livekit.io/agents/logic/workflows/).

## Node.js and Python

The Node.js SDK has most, but not all, of the Python SDK's features. Check the documentation for availability before using a feature, and avoid ones the Node.js SDK does not support.
