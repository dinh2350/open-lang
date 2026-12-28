import type { Lesson } from '@open-lang/shared';

/**
 * The lines that have the tutor give one lesson of the path. The lesson comes
 * from the catalog in the app, never from the job's metadata, which only names
 * it. None without a lesson.
 */
export function lessonInstructions(lesson: Lesson | undefined): string[] {
  if (lesson === undefined) return [];
  return [
    `The User opened the lesson "${lesson.title}". Its goal: ${lesson.goal}`,
    'After your opening line, name the lesson in Vietnamese and start on it, unless the User asks for something else.',
    'Teach these sentences in order.',
    ...lesson.sentences.map(
      ({ english, meaning }) => `- ${english} = ${meaning}`,
    ),
    'Then have the User try these tasks, one at a time, with those sentences.',
    ...lesson.tasks.map((task) => `* ${task}`),
  ];
}
