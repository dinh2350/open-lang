import {
  type AdminLesson,
  type LessonDraft,
  lessonDraftSchema,
} from '@open-lang/shared';

/** A line of a list, with a key that stays when it moves. */
export type Row<Fields> = Fields & { readonly key: number };

/** A lesson as it is being written. */
export interface LessonForm {
  readonly kind: LessonDraft['kind'];
  readonly title: string;
  readonly goal: string;
  readonly sentences: readonly Row<{
    readonly english: string;
    readonly meaning: string;
  }>[];
  readonly tasks: readonly Row<{ readonly text: string }>[];
  readonly character: string;
  readonly scene: string;
  readonly isReviewed: boolean;
}

let rows = 0;

export function toRow<Fields extends object>(fields: Fields): Row<Fields> {
  rows += 1;
  return { ...fields, key: rows };
}

const NO_SENTENCE = { english: '', meaning: '' };
const NO_TASK = { text: '' };

export const emptySentence = () => toRow(NO_SENTENCE);
export const emptyTask = () => toRow(NO_TASK);

/** The lesson to change, or an empty one of this kind. */
export function toForm(lesson: AdminLesson | LessonDraft['kind']): LessonForm {
  if (typeof lesson === 'string') {
    return {
      kind: lesson,
      title: '',
      goal: '',
      sentences: Array.from({ length: 4 }, emptySentence),
      tasks: Array.from({ length: 2 }, emptyTask),
      character: '',
      scene: '',
      isReviewed: false,
    };
  }
  return {
    kind: lesson.kind,
    title: lesson.title,
    goal: lesson.goal,
    sentences: lesson.sentences.map(toRow),
    tasks: lesson.tasks.map((text) => toRow({ text })),
    character: lesson.role?.character ?? '',
    scene: lesson.role?.scene ?? '',
    isReviewed: lesson.isReviewed,
  };
}

/** The lesson that is written, or what is wrong by the place it is in. */
export function readForm(form: LessonForm):
  | { readonly lesson: LessonDraft; readonly errors?: undefined }
  | {
      readonly lesson?: undefined;
      readonly errors: ReadonlyMap<string, string>;
    } {
  const { kind, title, goal, character, scene } = form;
  const { data, error } = lessonDraftSchema.safeParse({
    kind,
    title,
    goal,
    sentences: form.sentences.map(({ english, meaning }) => ({
      english,
      meaning,
    })),
    tasks: form.tasks.map(({ text }) => text),
    ...(kind === 'role_play' && { role: { character, scene } }),
  });
  if (data) return { lesson: data };
  return {
    errors: new Map(
      error.issues.map(({ path, message }) => [path.join('.'), message]),
    ),
  };
}

/** The list with the item at this place moved, if there is room. */
export function movedAt<Item>(
  items: readonly Item[],
  index: number,
  by: -1 | 1,
): Item[] {
  return items.toSpliced(index, 1).toSpliced(index + by, 0, items[index]);
}
