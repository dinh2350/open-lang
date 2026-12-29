import { BEGINNER_LESSON_TEXTS } from './beginner-lesson-texts.ts';
import { BEGINNER_STAGES } from './beginner-stages.ts';
import { CONFIDENT_LESSON_TEXTS } from './confident-lesson-texts.ts';
import { CONFIDENT_STAGES } from './confident-stages.ts';
import { OFFICE_LESSON_TEXTS } from './office-lesson-texts.ts';
import { OFFICE_STAGES } from './office-stages.ts';

/** What the lessons of a stage need to know of it. */
interface StageOfTexts {
  /** How much Vietnamese the tutor speaks in it; see `lessonSchema`. */
  readonly support: number;
  readonly topics: readonly { readonly id: string; readonly title: string }[];
}

/** What the letter before a source says of a sentence. */
const ORIGINS: Readonly<Record<string, string>> = {
  V: 'quoted',
  A: 'adapted',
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
function topicLessons(text: string, stages: readonly StageOfTexts[]) {
  const [topic = '', ...blocks] = text.trim().split('\n\n');
  const stage = stages.find(({ topics }) =>
    topics.some(({ id }) => id === topic),
  );
  const title = stage?.topics.find(({ id }) => id === topic)?.title ?? '';
  const lessons = blocks
    .filter((block) => block.startsWith('@'))
    .map((block) => ({ ...lessonOf(block), topic, stage: stage?.support }));
  const [character, scene] =
    blocks
      .find((block) => block.startsWith('? '))
      ?.slice(2)
      .split(' | ') ?? [];
  const rolePlay = {
    id: `${topic}-role-play`,
    topic,
    stage: stage?.support,
    role: { character, scene },
    title: `Nhập vai: ${title}`,
    goal: 'Dùng các câu của chủ đề trong một tình huống thật.',
    sentences: lessons.flatMap(({ sentences }) => sentences),
    tasks: ROLE_PLAY_TASKS,
  };
  return [...lessons, rolePlay];
}

/** The lessons a text writes for the topics of these stages. */
function lessonsOf(texts: string, stages: readonly StageOfTexts[]) {
  return texts
    .split('\n# ')
    .slice(1)
    .flatMap((text) => topicLessons(text, stages));
}

/** The lessons of the paths as written; `lessons.ts` checks them. */
export const PATH_LESSONS = [
  ...lessonsOf(OFFICE_LESSON_TEXTS, OFFICE_STAGES),
  ...lessonsOf(BEGINNER_LESSON_TEXTS, BEGINNER_STAGES),
  ...lessonsOf(CONFIDENT_LESSON_TEXTS, CONFIDENT_STAGES),
];
