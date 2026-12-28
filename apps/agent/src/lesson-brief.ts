import { isTopicTest, type Lesson } from '@open-lang/shared';

/** The test that ends a topic: what the User can say without being told. */
function testInstructions({ title, sentences }: Lesson): string[] {
  return [
    `The User opened the topic test "${title}".`,
    'This is a test of the topic, not a lesson.',
    'After your opening line, say in Vietnamese that this is the test, and start.',
    'Pick eight of the sentences below, one at a time.',
    'For each, describe in Vietnamese a situation that calls for it, and let the User say it in English.',
    'Never say the English before the User has tried.',
    'Accept another correct way of saying it.',
    'After each answer, say in one sentence whether it works, then go on.',
    'After the eighth, tell the User in Vietnamese which sentences to practise again.',
    ...sentences.map(({ english, meaning }) => `- ${english} = ${meaning}`),
  ];
}

/**
 * The lines that have the tutor give one lesson of the path. The lesson comes
 * from the catalog in the app, never from the job's metadata, which only names
 * it. None without a lesson.
 */
export function lessonInstructions(lesson: Lesson | undefined): string[] {
  if (lesson === undefined) return [];
  if (isTopicTest(lesson)) return testInstructions(lesson);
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
