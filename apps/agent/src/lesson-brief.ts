import {
  isTopicTest,
  type Lesson,
  type LessonContent,
  type Stage,
} from '@open-lang/shared';
import { oneLine } from './one-line.ts';

/** Whether the lesson is one of the catalog's topic tests. */
const isTest = (lesson: Lesson | LessonContent): lesson is Lesson =>
  'id' in lesson && isTopicTest(lesson);

/** From stage 2 on the tutor explains less in Vietnamese than its rules say. */
const REPLACES =
  'In this lesson, this replaces the rule "Explain in Vietnamese."';

/** How much Vietnamese the tutor speaks at each stage of a learning path. */
const STAGE_LINES: Readonly<Record<Stage, string>> = {
  1: 'This User is a beginner. Explain everything in Vietnamese. Keep your English sentences short and slow.',
  2: `${REPLACES} Give directions in simple English. Explain mistakes in Vietnamese.`,
  3: `${REPLACES} Speak mostly English. Use Vietnamese only when the User is stuck, or where a line below asks for it.`,
  4: `${REPLACES} Speak English at a normal speed. Use Vietnamese only when the User asks, or where a line below asks for it.`,
};

const stageOf = (lesson: Lesson | LessonContent): Stage | undefined =>
  'stage' in lesson ? lesson.stage : undefined;

/** How the User says a sentence from its meaning, one at a time. */
const FROM_MEANING_LINES: readonly string[] = [
  'For each, describe in Vietnamese a situation that calls for it, and let the User say it in English.',
  'Never say the English before the User has tried.',
  // The app counts only the sentence itself, so praise alone would mislead.
  'When the User says it another correct way, say that it works, then ask for the sentence of the lesson, giving only its first word.',
];

/** The test that ends a topic: what the User can say without being told. */
function testInstructions({ title, sentences }: Lesson): string[] {
  return [
    `The User opened the topic test "${title}".`,
    'This is a test of the topic, not a lesson.',
    'After your opening line, say in Vietnamese that this is the test, and start.',
    'Pick eight of the sentences below, one at a time.',
    ...FROM_MEANING_LINES,
    'After each answer, say in one sentence whether it works, then go on.',
    'After the eighth, tell the User in Vietnamese which sentences to practise again.',
    ...sentences.map(({ english, meaning }) => `- ${english} = ${meaning}`),
  ];
}

/** A short practice of the sentences the User has not said alone yet. */
function practiceInstructions(
  { title }: Lesson | LessonContent,
  sentences: Lesson['sentences'],
): string[] {
  return [
    `The User opened a short practice of the lesson "${title}".`,
    'Practise only the sentences below: the User has not said them on their own yet.',
    'After your opening line, say in Vietnamese that you practise what is left of the lesson, and start.',
    'Take the sentences one at a time.',
    ...FROM_MEANING_LINES,
    'When the User misses it twice, say the sentence, have them repeat it, and go on.',
    'After the last one, ask again for each they missed, from its situation, without saying it first.',
    'Then tell the User in Vietnamese which sentences they can say now, and end the practice.',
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
 * it, and may name the only sentences of it to practise. None without a lesson.
 */
export function lessonInstructions(
  lesson: Lesson | LessonContent | undefined,
  onlySentences: readonly string[] = [],
): string[] {
  if (lesson === undefined) return [];
  const stage = stageOf(lesson);
  const toPractise = lesson.sentences.filter(({ english }) =>
    onlySentences.includes(english),
  );
  const lines =
    toPractise.length > 0
      ? practiceInstructions(lesson, toPractise)
      : kindInstructions(lesson);
  if (stage === undefined) return lines;
  return [
    STAGE_LINES[stage],
    ...lines,
    "When a sentence has a person's name, have the User say their own.",
  ];
}

/** The lines of a topic test, a role play or a lesson. */
function kindInstructions(lesson: Lesson | LessonContent): string[] {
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
