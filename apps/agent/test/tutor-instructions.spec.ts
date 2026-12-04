import type { LearnerBrief } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import {
  OPENING_INSTRUCTIONS,
  OPENING_LINE,
  TUTOR_INSTRUCTIONS,
  tutorInstructions,
} from '../src/tutor-instructions.ts';

describe('The tutor instructions', () => {
  it('explains in Vietnamese and models sentences in English', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(/Vietnamese/);
    expect(TUTOR_INSTRUCTIONS).toMatch(/English/);
  });

  it('allows correcting the User at any time', () => {
    expect(TUTOR_INSTRUCTIONS).not.toContain('Never comment on or correct');
    expect(TUTOR_INSTRUCTIONS).toMatch(/correct/);
  });

  it('repeat slower on request', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(/slower/);
    expect(TUTOR_INSTRUCTIONS).toMatch(/repeat/);
  });

  it('missed note rule', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(/missed/);
    expect(TUTOR_INSTRUCTIONS).toMatch(/off-topic|does not answer/);
    expect(TUTOR_INSTRUCTIONS).toMatch(/could not (hear|catch)/);
  });

  it('asks for few, important notes', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(/few/);
    expect(TUTOR_INSTRUCTIONS).toContain('ghi lại câu này');
  });

  it('tells the tutor to save a correction when it corrects', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /When you correct the User, call saveNote with kind 'correction'/,
    );
    expect(TUTOR_INSTRUCTIONS).toMatch(/said set to what the User said/);
  });

  it('tells the tutor to save a phrase after the User practised a model sentence', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /practised an English model sentence that you taught, call saveNote with kind 'phrase'/,
    );
  });

  it('tells the tutor to save a word when it teaches one', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /teach a new useful word or expression, call saveNote with kind 'word'/,
    );
  });

  it('tells the tutor never to save the same thing twice', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(/Never save the same thing twice/);
  });

  it('tells the tutor to speak first and call saveNote after speaking, by default', () => {
    expect(TUTOR_INSTRUCTIONS).toBe(tutorInstructions('after-speaking'));
    expect(TUTOR_INSTRUCTIONS).toMatch(/say your reply first/i);
    expect(TUTOR_INSTRUCTIONS).toMatch(/saveNote after speaking/);
    expect(TUTOR_INSTRUCTIONS).not.toMatch(/saveNote first/);
  });

  it('tells the tutor to call saveNote first and then speak, when asked', () => {
    const instructions = tutorInstructions('before-speaking');

    expect(instructions).toMatch(/call saveNote first, before you speak/i);
    expect(instructions).not.toMatch(/say your reply first/i);
    expect(instructions).not.toMatch(/saveNote after speaking/);
  });

  it('gives no order for the missed note, which would contradict the one it was asked for', () => {
    for (const order of ['after-speaking', 'before-speaking'] as const) {
      expect(tutorInstructions(order)).not.toMatch(
        /Then call saveNote with kind 'missed'/,
      );
    }
  });

  it('differs only in the order of the note and the reply', () => {
    const lines = (text: string) => text.split('\n');
    // setPanel, deleteNote and editNote are called in the same place of the
    // turn as saveNote.
    const same = (line: string) =>
      !/saveNote (first|after)|Call (setPanel|deleteNote or editNote) (before|after)/.test(
        line,
      );

    expect(lines(tutorInstructions('before-speaking')).filter(same)).toEqual(
      lines(tutorInstructions('after-speaking')).filter(same),
    );
  });

  it('tells the tutor to call setPanel after it speaks by default, in the same turn', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /Call setPanel after you speak, in the same turn as your reply, never alone/,
    );
    expect(TUTOR_INSTRUCTIONS).not.toMatch(/Call setPanel before you speak/);
  });

  it('tells the tutor to call setPanel before it speaks when saveNote is called before', () => {
    const instructions = tutorInstructions('before-speaking');

    expect(instructions).toMatch(
      /Call setPanel before you speak, in the same turn as your reply/,
    );
    expect(instructions).not.toMatch(/Call setPanel after you speak/);
  });

  it.each(['transcript', 'notes', 'closed'])(
    'tells the tutor when to call setPanel with the panel %s',
    (panel) => {
      for (const order of ['after-speaking', 'before-speaking'] as const) {
        expect(tutorInstructions(order)).toContain(
          `call setPanel with panel "${panel}"`,
        );
      }
    },
  );

  it('tells the tutor to open the transcript when the User could not hear or understand', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /could not hear, catch or understand what you said, call setPanel with panel "transcript"/,
    );
  });

  it('tells the tutor never to open or close the panel on its own, and that a note is no reason to open it', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /Never open or close the panel on your own/,
    );
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /Saving a note is not a reason to open the panel/,
    );
  });

  it('does not forbid the panel in a turn that saves a note, which a sentence the User could not hear needs', () => {
    // The missed-sentence rule saves a note and the panel rule opens the
    // transcript, in the same turn: no line may forbid the one for the other.
    for (const order of ['after-speaking', 'before-speaking'] as const) {
      expect(tutorInstructions(order)).not.toMatch(
        /never when you save a note/i,
      );
    }
  });

  it('tells the tutor to call deleteNote when the User says they already know a note or asks to remove one', () => {
    for (const order of ['after-speaking', 'before-speaking'] as const) {
      expect(tutorInstructions(order)).toMatch(
        /When the User says they already know a note, or asks you to delete or remove one, call deleteNote with the kind and the English of that note, as you saved them/,
      );
    }
  });

  it('tells the tutor to call editNote when the User asks to change a note, with null for what stays', () => {
    for (const order of ['after-speaking', 'before-speaking'] as const) {
      const instructions = tutorInstructions(order);

      expect(instructions).toMatch(
        /When the User asks you to change a note, call editNote with the kind and the English of that note, as you saved them/,
      );
      for (const field of ['newKind', 'newEnglish', 'newMeaning', 'newSaid']) {
        expect(instructions).toContain(field);
      }
      expect(instructions).toMatch(/null for each field to leave/);
    }
  });

  it('tells the tutor to say in one sentence what it deleted or changed', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /Say in one sentence what you deleted or changed/,
    );
  });

  it('tells the tutor never to delete or change a note on its own', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /Never delete or change a note on your own/,
    );
  });

  it('tells the tutor to call deleteNote or editNote after it speaks by default, in the same turn', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /Call deleteNote or editNote after you speak, in the same turn as your reply, never alone/,
    );
    expect(TUTOR_INSTRUCTIONS).not.toMatch(
      /Call deleteNote or editNote before you speak/,
    );
  });

  it('tells the tutor to call deleteNote or editNote before it speaks when saveNote is called before', () => {
    const instructions = tutorInstructions('before-speaking');

    expect(instructions).toMatch(
      /Call deleteNote or editNote before you speak, in the same turn as your reply/,
    );
    expect(instructions).not.toMatch(
      /Call deleteNote or editNote after you speak/,
    );
  });

  it('says a plain request to repeat is not a missed sentence', () => {
    expect(TUTOR_INSTRUCTIONS).toMatch(
      /request to repeat or to speak slower is not a missed sentence/,
    );
    expect(TUTOR_INSTRUCTIONS).toMatch(/do not save a note for it/);
  });

  it('says nothing about Scenario or role-play', () => {
    expect(TUTOR_INSTRUCTIONS).not.toMatch(/Scenario|role-play/);
  });
});

describe('The opening', () => {
  it('is a Vietnamese question about what to learn today', () => {
    expect(OPENING_LINE).toBe('Chào bạn! Hôm nay bạn muốn học gì?');
  });

  it('tells the model to say the opening line exactly, in quotes at the end', () => {
    expect(OPENING_INSTRUCTIONS.endsWith(`"${OPENING_LINE}"`)).toBe(true);
  });
});

describe('The tutor instructions with a learner brief', () => {
  const brief: LearnerBrief = {
    version: 1,
    items: [
      { english: 'deadline', meaning: 'hạn chót', status: 'mastered' },
      { english: 'follow up', meaning: 'theo dõi lại', status: 'learning' },
    ],
  };

  it('tutorInstructions with a brief lists the items and the rules', () => {
    const instructions = tutorInstructions('after-speaking', brief);

    expect(instructions).toContain('- [mastered] deadline = hạn chót');
    expect(instructions).toContain('- [learning] follow up = theo dõi lại');
    expect(instructions).toContain('Do not teach a mastered item as new.');
    expect(instructions).toContain('Do not read this list aloud.');
  });

  it('puts the brief after the existing instructions, which stay as they are', () => {
    for (const order of ['after-speaking', 'before-speaking'] as const) {
      expect(
        tutorInstructions(order, brief).startsWith(
          `${tutorInstructions(order)}\n`,
        ),
      ).toBe(true);
    }
  });

  it("without a brief it is today's text", () => {
    expect(tutorInstructions('after-speaking', null)).toBe(TUTOR_INSTRUCTIONS);
    expect(tutorInstructions('before-speaking', null)).toBe(
      tutorInstructions('before-speaking'),
    );
  });

  it("with a brief that has no items it is today's text", () => {
    expect(tutorInstructions('after-speaking', { version: 1, items: [] })).toBe(
      TUTOR_INSTRUCTIONS,
    );
  });
});
