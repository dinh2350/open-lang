import { OFFICE_LESSON_TEXTS } from './office-lesson-texts.ts';
import { OFFICE_STAGES } from './office-stages.ts';

/** What the letter before a source says of a sentence. */
const ORIGINS: Readonly<Record<string, string>> = {
  V: 'quoted',
  A: 'adapted',
  N: 'new',
};

/** What the User tries in every role play that ends a topic. */
const ROLE_PLAY_TASKS = [
  'Đi hết tình huống bằng tiếng Anh',
  'Dùng ít nhất ba câu của chủ đề',
];

function sentenceOf(line: string) {
  const [english, rest = ''] = line.split(' = ');
  const [meaning, from = '', original] = rest.split(' | ');
  const [letter = '', id] = from.split(' ');
  return {
    english,
    meaning,
    source: { id, origin: ORIGINS[letter], original },
  };
}

/** A lesson, or the role play when its block opens with `? `. */
function lessonOf(block: string) {
  const [head = '', ...lines] = block.split('\n');
  const [id, title, goal] = head.slice(1).split(' | ');
  return {
    id,
    title,
    goal,
    sentences: lines.filter((line) => line.includes(' = ')).map(sentenceOf),
    tasks: lines
      .filter((line) => line.startsWith('* '))
      .map((line) => line.slice(2)),
  };
}

/** The lessons of one topic, then the role play that uses their sentences. */
function topicLessons(text: string) {
  const [topic = '', ...blocks] = text.trim().split('\n\n');
  const stage = OFFICE_STAGES.find(({ topics }) =>
    topics.some(({ id }) => id === topic),
  );
  const title = stage?.topics.find(({ id }) => id === topic)?.title ?? '';
  const lessons = blocks
    .filter((block) => block.startsWith('@'))
    .map((block) => ({ ...lessonOf(block), topic, stage: stage?.id }));
  const [character, scene] =
    blocks
      .find((block) => block.startsWith('? '))
      ?.slice(2)
      .split(' | ') ?? [];
  const rolePlay = {
    id: `${topic}-role-play`,
    topic,
    stage: stage?.id,
    role: { character, scene },
    title: `Nhập vai: ${title}`,
    goal: 'Dùng các câu của chủ đề trong một tình huống thật.',
    sentences: lessons.flatMap(({ sentences }) => sentences),
    tasks: ROLE_PLAY_TASKS,
  };
  return [...lessons, rolePlay];
}

/** The lessons of the office path as written; `lessons.ts` checks them. */
export const OFFICE_LESSONS = OFFICE_LESSON_TEXTS.split('\n# ')
  .slice(1)
  .flatMap(topicLessons);
