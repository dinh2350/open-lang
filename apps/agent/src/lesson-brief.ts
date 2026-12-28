import {
  isTopicTest,
  type Lesson,
  type LessonContent,
} from '@open-lang/shared';

/** What would end a line: the text of a written lesson is data, not rules. */
const BREAKS_A_LINE = /[\p{Cc}\p{Zl}\p{Zp}]/gu;
const oneLine = (text: string) => text.replace(BREAKS_A_LINE, ' ');

/** Whether the lesson is one of the catalog's topic tests. */
const isTest = (lesson: Lesson | LessonContent): lesson is Lesson =>
  'id' in lesson && isTopicTest(lesson);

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

/** A role play: the tutor is the other person, and corrects at the end. */
function rolePlayInstructions({
  title,
  goal,
  role,
  sentences,
}: Lesson & { role: NonNullable<Lesson['role']> }): string[] {
  return [
    `The User opened the role play "${title}". Its goal: ${goal}`,
    'This is a role play, not a drill.',
    `You play: ${role.character}. ${role.scene}`,
    'After your opening line, set the scene in Vietnamese in one sentence, then speak your part in English.',
    'Stay in the part and do not correct until the end.',
    'After about eight turns, step out of the part and name in Vietnamese one or two things to improve.',
    'These sentences may help the User; offer one only when they are stuck.',
    ...sentences.map(({ english, meaning }) => `- ${english} = ${meaning}`),
  ];
}

/** Whether the lesson is one of the catalog's role plays. */
const isRolePlay = (
  lesson: Lesson | LessonContent,
): lesson is Lesson & { role: NonNullable<Lesson['role']> } =>
  'role' in lesson && lesson.role !== undefined;

/**
 * The lines that have the tutor give one lesson of the path. The lesson comes
 * from the catalog in the app, never from the job's metadata, which only names
 * it. None without a lesson.
 */
export function lessonInstructions(
  lesson: Lesson | LessonContent | undefined,
): string[] {
  if (lesson === undefined) return [];
  if (isTest(lesson)) return testInstructions(lesson);
  if (isRolePlay(lesson)) return rolePlayInstructions(lesson);
  return [
    `The User opened the lesson "${oneLine(lesson.title)}". Its goal: ${oneLine(lesson.goal)}`,
    'After your opening line, name the lesson in Vietnamese and start on it, unless the User asks for something else.',
    'Teach these sentences in order.',
    ...lesson.sentences.map(
      ({ english, meaning }) => `- ${oneLine(english)} = ${oneLine(meaning)}`,
    ),
    'Then have the User try these tasks, one at a time, with those sentences.',
    ...lesson.tasks.map((task) => `* ${oneLine(task)}`),
  ];
}
