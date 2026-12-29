import type { LearnerBrief } from '@open-lang/shared';

/**
 * What would end a line, or act as a control, in a field the model reads:
 * every control character (newline, tab, escape...) and the Unicode line and
 * paragraph separators.
 */
const BREAKS_A_LINE = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

/** A field on one line: each newline or control character becomes a space. */
function oneLine(field: string): string {
  return field.replace(BREAKS_A_LINE, ' ');
}

/** How a level check goes: the User shows what they can do on their own. */
const ASSESSMENT_LINES = [
  'This is a level check, not a lesson.',
  'Ask five questions in English, one per turn, each harder than the one before.',
  'Do not correct, hint or teach during the check.',
  'Save no note during the check.',
  'After the fifth answer, thank the User in Vietnamese and tell them to press Kết thúc to see the result.',
];

/** How a review goes, on top of what is said about the items. */
const REVIEW_LINES = [
  'This is a review lesson of the items above.',
  'Take one item at a time, in the order they are listed.',
  'Ask a short situation so the User recalls the item, do not say it first.',
];

/**
 * How a retelling goes: the same thing told three times, each time in less
 * time, so the words come faster. The tutor corrects between the rounds, when
 * the correction can still be used, and never while the User speaks.
 */
const RETELL_LINES = [
  'This is a retelling lesson: the User tells the same thing three times.',
  'After your opening line, ask in Vietnamese for one familiar topic to tell about, and offer two examples from work or daily life.',
  'When the User has a topic, tell them in Vietnamese to press Bắt đầu kể, then wait.',
  'While the User is telling it, do not correct, ask or teach: answer a pause with "Mm-hm" and nothing else.',
  'The User tells you when a round is over.',
  'After the first and the second round, name one or two mistakes that matter most, give the better English for each, and ask the User to tell it again.',
  'Do not ask for new content between the rounds.',
  'After the third round, say in Vietnamese what got better from the first round to the third, and name the one thing to remember.',
  'These lines replace the rules about hints and drills above.',
];

/**
 * The lines that tell the tutor what the User has already studied, from the
 * learner brief the job came with. They are the end of the tutor's
 * instructions, so they are in English, one idea per sentence, one sentence
 * per line, and each item stays on one line: the text of an item is data
 * from the User's Notes, and must not become a line of instructions. There
 * are none without a brief, or without items in an ordinary lesson, so the
 * tutor is then exactly as it is without a brief.
 */
export function learnerBriefInstructions(brief: LearnerBrief | null): string[] {
  if (brief?.focus === 'assessment') return ASSESSMENT_LINES;
  if (brief === null) return [];
  const retell = brief.focus === 'retell' ? RETELL_LINES : [];
  if (brief.items.length === 0) return retell;
  return [
    'The User has already studied the items below.',
    'Do not read this list aloud.',
    ...brief.items.map(
      ({ english, meaning, status }) =>
        `- [${status}] ${oneLine(english)} = ${oneLine(meaning)}`,
    ),
    'Do not teach a mastered item as new.',
    'When the User brings up a mastered item, confirm it briefly and move on.',
    'You may review a learning item briefly when it fits.',
    'Never teach a learning item from scratch.',
    'Prefer teaching something the User has not studied yet.',
    ...(brief.items.some(({ status }) => status === 'learning')
      ? [
          'When the User has not chosen a topic, first offer to practise one learning item.',
        ]
      : []),
    'Do not save a note for an item in the list unless you taught it again.',
    ...(brief.focus === 'review' ? REVIEW_LINES : []),
    ...retell,
  ];
}
