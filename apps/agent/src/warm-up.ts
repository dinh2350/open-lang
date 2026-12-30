import {
  isTopicTest,
  type LearnerBrief,
  type Lesson,
  type LessonContent,
} from '@open-lang/shared';
import { oneLine } from './one-line.ts';

/** Whether the lesson teaches sentences: no topic test and no role play. */
function teaches(lesson: Lesson | LessonContent): boolean {
  if (!('id' in lesson)) return true;
  return lesson.role === undefined && !isTopicTest(lesson);
}

/**
 * The lines that start a lesson with what the User got wrong before. The text
 * of a sentence is data from their own turns, so each stays on one line.
 */
export function warmUpInstructions(
  warmUp: LearnerBrief['warmUp'],
  lesson: Lesson | LessonContent | undefined,
): string[] {
  if (warmUp === undefined || lesson === undefined || !teaches(lesson)) {
    return [];
  }
  return [
    'Before the lesson, warm up with the sentences below.',
    'The User got them wrong in an earlier Conversation. In brackets is why, or what it means.',
    'After your opening line, say in Vietnamese that you start with a quick warm-up.',
    'For each, say its meaning in Vietnamese and let the User say it in English. Never say the English first.',
    'If they miss it, give one hint, then the right sentence, and go on.',
    'Then go on to the lesson.',
    ...warmUp.map(
      ({ english, meaning }) => `+ ${oneLine(english)} (${oneLine(meaning)})`,
    ),
  ];
}
