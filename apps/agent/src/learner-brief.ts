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
 * The lines that tell the tutor what the User has already studied, from the
 * learner brief the job came with. They are the end of the tutor's
 * instructions, so they are in English, one idea per sentence, one sentence
 * per line, and each item stays on one line: the text of an item is data
 * from the User's Notes, and must not become a line of instructions. There
 * are none without a brief or without items, so the tutor is then exactly as
 * it is without a brief.
 */
export function learnerBriefInstructions(brief: LearnerBrief | null): string[] {
  if (brief?.focus === 'assessment') return ASSESSMENT_LINES;
  if (brief === null || brief.items.length === 0) return [];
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
  ];
}
