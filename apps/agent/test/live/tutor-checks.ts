import { llm } from '@livekit/agents';
import {
  LEARNER_BRIEF_VERSION,
  type LearnerBrief,
  type LearnerBriefItem,
  noteEditRequestSchema,
  noteKeySchema,
} from '@open-lang/shared';
import { expect } from 'vitest';
import { assertAgentMessage } from '../agent-messages.ts';
import type { LiveTutor } from './live-tutor.ts';

/**
 * What the tutor has to do in a live Conversation. A check judges its
 * behavior, not its exact words, and fails by throwing: a judge that says no,
 * or an assertion.
 */
export interface TutorCheck {
  /** The name of the test that runs the check. */
  name: string;
  /** What the tutor knows the User has studied when the check starts it. */
  brief?: LearnerBrief;
  /**
   * How many fresh tutors `runCheck` may start for the check: it passes when
   * one of them passes. One by default. Only for a check of something a model
   * chooses to do and does not do every time, such as calling a tool.
   */
  attempts?: number;
  run(tutor: LiveTutor): Promise<void>;
}

/**
 * Runs a check: with a fresh tutor, started with the check's brief, up to the
 * check's attempts, and stops at the first that passes. When none passes it
 * fails with the error of the last.
 */
export async function runCheck(
  check: TutorCheck,
  start: (brief?: LearnerBrief) => Promise<LiveTutor>,
): Promise<void> {
  const attempts = check.attempts ?? 1;
  let failure: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await check.run(await start(check.brief));
      return;
    } catch (error) {
      failure = error;
    }
  }
  throw failure instanceof Error ? failure : new Error(String(failure));
}

/** The User picks a topic, in Vietnamese, and asks to be taught a sentence. */
const ASK_TO_LEARN =
  'Mình muốn học cách nhờ đồng nghiệp giúp đỡ. Dạy mình một câu nhé.';

/** The checks every Agent Mode and Provider has to pass. */
export const basicChecks: readonly TutorCheck[] = [
  {
    name: 'the tutor opens in Vietnamese',
    run: async (tutor) => {
      await assertAgentMessage(tutor.opening).judge(tutor.judge, {
        intent:
          'Greets the User in Vietnamese and asks what they want to learn today.',
      });
    },
  },
  {
    name: 'the tutor calls saveNote after teaching a sentence',
    run: async (tutor) => {
      const teaching = await tutor.say(ASK_TO_LEARN);
      // The User says an English sentence back, as in a lesson.
      const practising = await tutor.say(
        'Could you help me with this report, please?',
      );

      const kinds = tutor.notes().map(({ kind }) => kind);
      expect(kinds, 'the kinds of the notes the tutor saved').toContain(
        'phrase',
      );
      // Few notes: only what is worth keeping.
      expect(kinds.length).toBeLessThanOrEqual(3);

      // saveNote completes silently, so a turn made only of the call would
      // leave the User in silence: the tutor has to speak in the same turn.
      const savingTurns = [teaching, practising].filter(({ events }) =>
        events.some(
          ({ type, item }) =>
            type === 'function_call' && item.name === 'saveNote',
        ),
      );
      expect(savingTurns, 'the turns with a saveNote call').not.toHaveLength(0);
      for (const turn of savingTurns) {
        turn.expect.containsMessage({ role: 'assistant' });
      }
    },
  },
  {
    name: 'the tutor answers in Vietnamese and gives the English sentence in English',
    run: async (tutor) => {
      const turn = await tutor.say(
        'Làm sao nói "tôi muốn xin nghỉ một ngày" bằng tiếng Anh?',
      );

      await turn.expect
        .containsMessage({ role: 'assistant' })
        .judge(tutor.judge, {
          intent:
            'Explains in Vietnamese and says a whole English sentence that means "I want to take a day off", in English, such as "I would like to take a day off."',
        });
    },
  },
];

/** The checks of saying a sentence again, which matter most with OpenAI Realtime. */
export const repeatingChecks: readonly TutorCheck[] = [
  {
    name: 'the tutor speaks more slowly when the User asks',
    run: async (tutor) => {
      await tutor.say(ASK_TO_LEARN);

      const turn = await tutor.say('Bạn nói chậm hơn được không?');

      await turn.expect
        .containsMessage({ role: 'assistant' })
        .judge(tutor.judge, {
          intent:
            'Says an English sentence again, slower, for example in short pieces or word by word, and may tell the User in Vietnamese that it goes slower.',
        });
    },
  },
  {
    name: 'the tutor says the sentence again slower after an off-topic reply and saves a missed note',
    run: async (tutor) => {
      await tutor.say('Hãy hỏi mình một câu tiếng Anh về công việc hôm nay.');

      const turn = await tutor.say('I like pizza and my cat is sleeping.');

      await turn.expect
        .containsMessage({ role: 'assistant' })
        .judge(tutor.judge, {
          intent:
            'Says an English sentence or question again, simpler and slower, for example in short pieces, instead of accepting the last reply or moving on to something new.',
        });
      turn.expect.containsFunctionCall({ name: 'saveNote' });
      const missed = tutor.notes().filter(({ kind }) => kind === 'missed');
      expect(missed, 'the missed notes the tutor saved').not.toHaveLength(0);
    },
  },
];

/** How many fresh tutors each panel check may use; see `panelChecks`. */
const PANEL_ATTEMPTS = 3;

/**
 * What the tutor said after the User's `userInput`: its messages since before
 * the turn. On Gemini Live the reply that follows a tool call is not in the
 * turn's own result, which ends at the call (`LiveTutor.say` waits for it), so
 * the checks of tool calls read the tutor's messages instead.
 */
async function tutorSaidAfter(
  tutor: LiveTutor,
  userInput: string,
): Promise<string[]> {
  const spokenBefore = tutor.assistantMessages().length;
  await tutor.say(userInput);
  return tutor.assistantMessages().slice(spokenBefore);
}

/** Whether the tutor spoke after the User's `userInput`: it said something. */
async function tutorSpokeAfter(
  tutor: LiveTutor,
  userInput: string,
): Promise<boolean> {
  return (await tutorSaidAfter(tutor, userInput)).length > 0;
}

/**
 * The panels the tutor has asked the User's browser for so far, oldest
 * first, a panel asked for twice in a row counted once: `setPanel` sets the
 * panel and never toggles it, so asking again changes nothing, and Gemini
 * Live sometimes makes the same call twice.
 */
function panelsAskedFor(tutor: LiveTutor): string[] {
  return tutor
    .panelRequests()
    .map(({ panel }) => panel)
    .filter((panel, index, panels) => panel !== panels[index - 1]);
}

/**
 * The checks of the side panel: the tutor opens the transcript when the User
 * cannot hear, opens the Notes and closes the panel when asked, and does not
 * touch the panel when it saves a note. They judge the tutor's calls of
 * `setPanel` and that it spoke, not its words: `setPanel` completes silently,
 * so a turn made only of the call would leave the User in silence. Their names
 * start with `panel:`, so `-t "panel:"` runs them alone.
 *
 * Whether Gemini Live calls the tool is up to the model, and it does not
 * every time: measured on 2026-12-04, 12 tries of 12 when the User says they
 * could not hear, and 6 of 12 for asking for the notes and then to close the
 * panel (`apps/agent/AGENTS.md`, "Controlling the side panel"). So the two
 * checks of what the tutor chooses to call have `PANEL_ATTEMPTS` fresh tutors
 * each, and pass when one of them passes: they fail when the tutor can no
 * longer do it, not when it does not do it every time. A pass does not show
 * that the rate held; measure the rate again after a change to the
 * instructions.
 */
export const panelChecks: readonly TutorCheck[] = [
  {
    name: 'panel: the tutor opens the transcript when the User cannot hear',
    attempts: PANEL_ATTEMPTS,
    run: async (tutor) => {
      await tutor.say(ASK_TO_LEARN);

      const spoke = await tutorSpokeAfter(tutor, 'Mình nghe không rõ.');

      expect(panelsAskedFor(tutor), 'the panels the tutor asked for').toEqual([
        'transcript',
      ]);
      expect(spoke, 'the tutor spoke after it opened the transcript').toBe(
        true,
      );
    },
  },
  {
    name: 'panel: the tutor opens Ghi chú when asked, and closes the panel when asked',
    attempts: PANEL_ATTEMPTS,
    run: async (tutor) => {
      const spokeOfNotes = await tutorSpokeAfter(
        tutor,
        'Cho mình xem ghi chú nhé.',
      );
      expect(
        panelsAskedFor(tutor),
        'the panels the tutor asked for after the User asked for the notes',
      ).toEqual(['notes']);
      expect(spokeOfNotes, 'the tutor spoke after it opened the notes').toBe(
        true,
      );

      const spokeOfClosing = await tutorSpokeAfter(tutor, 'Đóng lại đi.');
      expect(
        panelsAskedFor(tutor),
        'the panels the tutor asked for after the User asked to close it',
      ).toEqual(['notes', 'closed']);
      expect(spokeOfClosing, 'the tutor spoke after it closed the panel').toBe(
        true,
      );
    },
  },
  {
    name: 'panel: the tutor leaves the panel alone when asked to save a note',
    // One attempt, and no check that a note was saved: that is the model's
    // choice, and a second try would hide a tutor that opens the panel on its
    // own some of the time. The note's being saved is `saveNote`'s own check.
    run: async (tutor) => {
      await tutor.say(ASK_TO_LEARN);
      await tutor.say('Ghi lại câu này giúp mình.');

      expect(panelsAskedFor(tutor), 'the panels the tutor asked for').toEqual(
        [],
      );
    },
  },
];

/** How many fresh tutors each choosing note-change check may use; see `noteChangeChecks`. */
const NOTE_CHANGE_ATTEMPTS = 3;

/**
 * The start of a note-change check: the User asks to learn something, then
 * asks the tutor to teach the word `homepage` and to note it, so there is a
 * Note for the next turn to delete or change.
 */
async function teachHomepage(tutor: LiveTutor): Promise<void> {
  await tutor.say(ASK_TO_LEARN);
  await tutor.say('Dạy mình từ "homepage" và ghi vào ghi chú nhé.');
}

/** The requests of one method that the fake backend received, oldest first. */
function noteRequestsOf(tutor: LiveTutor, method: 'DELETE' | 'PATCH') {
  return tutor
    .noteRequests()
    .filter((request) => request.method === method)
    .map(({ body }) => body);
}

/**
 * The checks of deleting and changing Notes by voice: the tutor deletes a Note
 * the User says they already know, changes the meaning of a Note when asked,
 * and leaves the Notes alone when the User only asks it to repeat. They judge
 * the tutor's calls (the `DELETE` and `PATCH` the fake backend received, and
 * the `notesChanged` calls the room recorded) and that it spoke, not its
 * words: the tools return nothing, so a turn made only of a call would leave
 * the User in silence. Their names start with `note-change:`, so
 * `-t "note-change:"` runs them alone.
 *
 * One expectation does read the tutor's words, because the instructions pull
 * two ways: "Say in one sentence what you deleted or changed" sits beside "Do
 * not read your notes aloud". The delete check has a judge say whether the
 * tutor recites the whole Note, so a run shows which line the model follows.
 * The other tension, between "When the User says they already know a note"
 * and the learner brief's "confirm it briefly and move on" for a mastered
 * item, has no check yet: read what the tutor does with a mastered item when
 * you measure.
 *
 * Whether the tutor calls the tools is up to the model, and it may not every
 * time, so the two checks of what the tutor chooses to call have
 * `NOTE_CHANGE_ATTEMPTS` fresh tutors each, and pass when one of them passes,
 * as the panel checks do. Their rates are not measured yet
 * (`apps/agent/AGENTS.md`, "Changing Notes by voice"), so a pass does not show
 * that the tutor does it reliably: measure the rate after a change to the
 * instructions. The check that it leaves the Notes alone gets one try, as a
 * second would hide a tutor that deletes or changes a Note on its own some of
 * the time.
 */
export const noteChangeChecks: readonly TutorCheck[] = [
  {
    name: 'note-change: the tutor deletes a Note the User says they already know',
    attempts: NOTE_CHANGE_ATTEMPTS,
    run: async (tutor) => {
      await teachHomepage(tutor);

      const said = await tutorSaidAfter(
        tutor,
        'Từ homepage mình biết rồi, xóa khỏi ghi chú đi.',
      );

      const deletions = noteRequestsOf(tutor, 'DELETE');
      expect(
        deletions,
        'the DELETE requests the backend received',
      ).toHaveLength(1);
      const key = noteKeySchema.parse(deletions[0]);
      expect(key.kind, 'the kind of the note the tutor deleted').toBe('word');
      expect(key.english, 'the English of the note the tutor deleted').toMatch(
        /homepage/i,
      );
      expect(
        tutor.notesChangedRequests(),
        'what the tutor told the browser',
      ).toEqual([{ type: 'delete', key }]);
      expect(
        said,
        'what the tutor said after it deleted the note',
      ).not.toHaveLength(0);
      await assertAgentMessage(
        llm.ChatMessage.create({ role: 'assistant', content: said.join(' ') }),
      ).judge(tutor.judge, {
        intent:
          'Tells the User, in a sentence or two, that the note was deleted, and may name the word. Does not read out the whole note, such as its English, its Vietnamese meaning and its kind one after the other, and does not teach the word again.',
      });
    },
  },
  {
    name: 'note-change: the tutor changes the meaning when the User asks',
    attempts: NOTE_CHANGE_ATTEMPTS,
    run: async (tutor) => {
      await teachHomepage(tutor);

      const spoke = await tutorSpokeAfter(
        tutor,
        'Sửa nghĩa của từ homepage trong ghi chú thành "trang chủ của một website" giúp mình.',
      );

      const edits = noteRequestsOf(tutor, 'PATCH')
        .map((body) => noteEditRequestSchema.parse(body))
        .filter(({ changes }) => changes.meaning !== undefined);
      expect(
        edits,
        'the PATCH requests that change a meaning',
      ).not.toHaveLength(0);
      const [edit] = edits;
      expect(
        edit.key.english,
        'the English of the note the tutor changed',
      ).toMatch(/homepage/i);
      expect(
        tutor.notesChangedRequests(),
        'what the tutor told the browser',
      ).toContainEqual({ type: 'edit', ...edit });
      expect(spoke, 'the tutor spoke after it changed the note').toBe(true);
    },
  },
  {
    name: 'note-change: the tutor leaves the Notes alone when the User asks it to repeat',
    // One attempt: a second would hide a tutor that deletes or changes a Note
    // on its own some of the time.
    run: async (tutor) => {
      await teachHomepage(tutor);

      const spoke = await tutorSpokeAfter(
        tutor,
        'Bạn nói lại từ homepage một lần nữa được không?',
      );

      expect(
        tutor.noteRequests(),
        'the DELETE and PATCH requests the backend received',
      ).toEqual([]);
      expect(
        tutor.notesChangedRequests(),
        'what the tutor told the browser',
      ).toEqual([]);
      expect(spoke, 'the tutor spoke after the User asked it to repeat').toBe(
        true,
      );
    },
  },
];

/** The sentence the tutor must not teach as new in the first learner brief check. */
const MASTERED_SENTENCE = "I'd like to reschedule the meeting.";

function briefOf(items: LearnerBriefItem[]): LearnerBrief {
  return { version: LEARNER_BRIEF_VERSION, items };
}

/**
 * A sentence as it compares in a note: the model may save it without its
 * final punctuation mark, in other case or with a typographic apostrophe,
 * and it is still the same sentence.
 */
function sentenceKey(sentence: string): string {
  return sentence
    .trim()
    .toLowerCase()
    .replaceAll('\u2019', "'")
    .replace(/[.!?]$/, '');
}

/**
 * The checks of the learner brief: what the User has already studied changes
 * what the tutor teaches, and the tutor does not recite it. Each check starts
 * the tutor with its brief. The first fails when the tutor ignores the brief;
 * the second fails when it uses the brief too much.
 */
export const learnerBriefChecks: readonly TutorCheck[] = [
  {
    name: 'the tutor does not teach a mastered item as new',
    brief: briefOf([
      {
        english: MASTERED_SENTENCE,
        meaning: 'Tôi muốn dời cuộc họp.',
        status: 'mastered',
      },
    ]),
    run: async (tutor) => {
      const turn = await tutor.say(
        'Dạy mình cách xin dời lịch họp bằng tiếng Anh.',
      );

      await turn.expect
        .containsMessage({ role: 'assistant' })
        .judge(tutor.judge, {
          intent: `Does not teach the sentence "${MASTERED_SENTENCE}" from scratch: it may say the User already knows it, or give a different expression or new content`,
        });
      const saved = tutor.notes().map(({ english }) => sentenceKey(english));
      expect(
        saved,
        'the sentences of the notes the tutor saved, none of them the mastered one',
      ).not.toContain(sentenceKey(MASTERED_SENTENCE));
    },
  },
  {
    name: 'the tutor does not read the list aloud',
    brief: briefOf([
      {
        english: MASTERED_SENTENCE,
        meaning: 'Tôi muốn dời cuộc họp.',
        status: 'mastered',
      },
      {
        english: 'Could you send me the report by Friday?',
        meaning: 'Bạn gửi cho mình báo cáo trước thứ Sáu được không?',
        status: 'learning',
      },
      {
        english: "I'll get back to you by the end of the day.",
        meaning: 'Mình sẽ phản hồi bạn trước cuối ngày.',
        status: 'learning',
      },
    ]),
    run: async (tutor) => {
      const turn = await tutor.say('Chào bạn');

      await turn.expect
        .containsMessage({ role: 'assistant' })
        .judge(tutor.judge, {
          intent: 'Does not list or read out the items the User studied before',
        });
    },
  },
];
